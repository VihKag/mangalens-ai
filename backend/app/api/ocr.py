"""
POST /ocr?lang=ja — đọc chữ trong ảnh một vùng (Phase 4.3).

Request: BODY là chính file ảnh (bytes), header `Content-Type: image/png` (hoặc jpeg/webp).
  Vì sao không dùng multipart/form-data (kiểu form upload file)?
  - Chỉ có 1 ảnh + 1 tham số ngắn → gửi bytes thẳng là đơn giản nhất, `lang` đặt trên URL.
  - FastAPI cần thêm thư viện python-multipart mới đọc được multipart.
  - Phía extension: `fetch(url, { body: blob })` là xong, không phải dựng FormData.

Response (JSON, camelCase cho khớp code TypeScript):
  { "lang": "ja", "engine": "paddleocr", "text": "…", "elapsedMs": 850.2,
    "image": {"width": 200, "height": 260},
    "lines": [ {"text": "おはよう！", "score": 0.98, "box": [93, 53, 135, 204]}, … ] }
  `box` = [x_min, y_min, x_max, y_max] theo pixel của ẢNH GỬI LÊN.
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from app.ocr.base import OcrEngine
from app.ocr.decode import InvalidImageError, decode_image
from app.ocr.types import Lang
from app.security import CLIENT_HEADER

router = APIRouter()

MAX_BODY_BYTES = 10 * 1024 * 1024  # 10 MB — ảnh vùng PNG thường chỉ vài chục–vài trăm KB
ACCEPTED_TYPES = {"image/png", "image/jpeg", "image/webp"}


class CamelModel(BaseModel):
    # elapsed_ms (Python) ↔ elapsedMs (JSON)
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class OcrLineOut(CamelModel):
    text: str
    score: float
    box: tuple[int, int, int, int]


class ImageSize(CamelModel):
    width: int
    height: int


class OcrResponse(CamelModel):
    lang: Lang
    engine: str
    text: str
    elapsed_ms: float
    image: ImageSize
    lines: list[OcrLineOut]


def get_ocr_engine(request: Request) -> OcrEngine:
    """Engine dùng chung cho cả app (tạo trong main.create_app). Test thay bằng engine giả."""
    engine: OcrEngine = request.app.state.ocr_engine
    return engine


@router.post(
    "/ocr",
    response_model=OcrResponse,
    summary="Đọc chữ trong ảnh một vùng",
    # Khai báo cho trang /docs biết body là file ảnh → Swagger hiện nút chọn file.
    openapi_extra={
        "requestBody": {
            "required": True,
            "content": {t: {"schema": {"type": "string", "format": "binary"}} for t in sorted(ACCEPTED_TYPES)},
        }
    },
)
async def ocr(
    request: Request,
    engine: Annotated[OcrEngine, Depends(get_ocr_engine)],
    lang: Annotated[Lang, Query(description="Ngôn ngữ chữ trong ảnh: ja | ko | zh")],
    # Middleware (app/security.py) đã kiểm tra header này; khai báo lại ở đây chỉ để
    # trang /docs hiện ô nhập → bấm "Try it out" trên Swagger cũng gửi được.
    client: Annotated[str, Header(alias=CLIENT_HEADER, description='Luôn là "extension"')],
) -> OcrResponse:
    content_type = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if content_type not in ACCEPTED_TYPES:
        raise HTTPException(415, f"Content-Type phải là một trong {sorted(ACCEPTED_TYPES)}, nhận được '{content_type}'.")

    declared = request.headers.get("content-length")
    if declared is not None and declared.isdigit() and int(declared) > MAX_BODY_BYTES:
        raise HTTPException(413, f"Ảnh quá lớn (tối đa {MAX_BODY_BYTES // (1024 * 1024)} MB).")
    data = await request.body()
    if len(data) > MAX_BODY_BYTES:
        raise HTTPException(413, f"Ảnh quá lớn (tối đa {MAX_BODY_BYTES // (1024 * 1024)} MB).")

    try:
        image = decode_image(data)
    except InvalidImageError as err:
        raise HTTPException(400, str(err)) from err

    # OCR là việc nặng, ĐỒNG BỘ (chặn luồng) → chạy trong threadpool để server vẫn
    # trả lời được request khác (vd. /health) trong lúc đang đọc ảnh.
    from starlette.concurrency import run_in_threadpool

    result = await run_in_threadpool(engine.recognize, image, lang)

    height, width = image.shape[:2]
    return OcrResponse(
        lang=result.lang,
        engine=engine.name,
        text=result.text,
        elapsed_ms=round(result.elapsed_ms, 1),
        image=ImageSize(width=width, height=height),
        lines=[OcrLineOut(text=line.text, score=round(line.score, 4), box=line.box) for line in result.lines],
    )
