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
    "lines": [ {"text": "おはよう！", "score": 0.98, "box": [93, 53, 135, 204]}, … ],
    "blocks": [ {"box": [55, 53, 135, 204], "lines": [0, 1], "vertical": true}, … ] }
  `box` = [x_min, y_min, x_max, y_max] theo pixel của ẢNH GỬI LÊN.
  Phase 9.1: `lines` đã bỏ dòng rác và sắp theo THỨ TỰ ĐỌC; `blocks` = các bong bóng (chỉ số vào `lines`);
  `text` = dòng trong khối cách nhau "
", các khối cách nhau một dòng trống (app/ocr/layout.py).
"""

from typing import Annotated

from fastapi import APIRouter, Depends, Header, Query, Request
from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel

from app.api.image_body import IMAGE_BODY_OPENAPI, read_image_body
from app.ocr.base import OcrEngine
from app.ocr.layout import arrange, blocks_text
from app.ocr.types import Lang
from app.security import CLIENT_HEADER

router = APIRouter()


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


class OcrBlockOut(CamelModel):
    box: tuple[int, int, int, int]
    lines: list[int]
    vertical: bool


class OcrResponse(CamelModel):
    lang: Lang
    engine: str
    text: str
    elapsed_ms: float
    image: ImageSize
    lines: list[OcrLineOut]
    blocks: list[OcrBlockOut]


def get_ocr_engine(request: Request) -> OcrEngine:
    """Engine dùng chung cho cả app (tạo trong main.create_app). Test thay bằng engine giả."""
    engine: OcrEngine = request.app.state.ocr_engine
    return engine


@router.post(
    "/ocr",
    response_model=OcrResponse,
    summary="Đọc chữ trong ảnh một vùng",
    openapi_extra=IMAGE_BODY_OPENAPI,  # /docs hiện nút chọn file
)
async def ocr(
    request: Request,
    engine: Annotated[OcrEngine, Depends(get_ocr_engine)],
    lang: Annotated[Lang, Query(description="Ngôn ngữ chữ trong ảnh: ja | ko | zh | en")],
    # Middleware (app/security.py) đã kiểm tra header này; khai báo lại ở đây chỉ để
    # trang /docs hiện ô nhập → bấm "Try it out" trên Swagger cũng gửi được.
    client: Annotated[str, Header(alias=CLIENT_HEADER, description='Luôn là "extension"')],
) -> OcrResponse:
    image = await read_image_body(request)

    # OCR là việc nặng, ĐỒNG BỘ (chặn luồng) → chạy trong threadpool để server vẫn
    # trả lời được request khác (vd. /health) trong lúc đang đọc ảnh.
    from starlette.concurrency import run_in_threadpool

    result = await run_in_threadpool(engine.recognize, image, lang)

    lines, blocks = arrange(result.lines, lang)
    height, width = image.shape[:2]
    return OcrResponse(
        lang=result.lang,
        engine=engine.name,
        text=blocks_text(lines, blocks),
        elapsed_ms=round(result.elapsed_ms, 1),
        image=ImageSize(width=width, height=height),
        lines=[OcrLineOut(text=line.text, score=round(line.score, 4), box=line.box) for line in lines],
        blocks=[OcrBlockOut(box=block.box, lines=block.lines, vertical=block.vertical) for block in blocks],
    )
