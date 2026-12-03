"""
POST /inpaint?boxes=x1,y1,x2,y2;x1,y1,x2,y2 — xoá chữ gốc trong ảnh một vùng (Phase 8.1).

Request: giống POST /ocr (D26) — BODY là file ảnh, `Content-Type: image/png|jpeg|webp`.
  `boxes` = khung các dòng chữ (chính là `lines[].box` mà POST /ocr trả về cho CÙNG ảnh),
  ngăn nhau bằng `;`. Tối đa 200 khung.

Response (JSON camelCase):
  { "engine": "opencv-telea", "image": "data:image/png;base64,…", "width": 200, "height": 260,
    "background": [255, 255, 255], "maskRatio": 0.08, "elapsedMs": 4.2,
    "bubbles": [[12, 20, 180, 230], null] }
  `image` = ảnh đã xoá chữ, cùng kích thước ảnh gửi lên (data URL để extension dùng thẳng làm <img src>).
  `background` = màu nền quanh chữ (R, G, B) → extension chọn màu chữ dịch (đen/trắng).
  `bubbles` (2026-12-03) = với MỖI khung trong `boxes`: khung chữ nhật trong lòng bong bóng chứa nó
  (x1,y1,x2,y2, pixel ảnh) hoặc null — extension vẽ bản dịch lấp đầy bong bóng (app/inpaint/bubbles.py).
"""

import base64
from typing import Annotated

import cv2
from fastapi import APIRouter, Header, HTTPException, Query, Request
from pydantic import BaseModel, ConfigDict
from pydantic.alias_generators import to_camel
from starlette.concurrency import run_in_threadpool

from app.api.image_body import IMAGE_BODY_OPENAPI, read_image_body
from app.inpaint.bubbles import find_bubbles
from app.inpaint.opencv_inpaint import ENGINE_NAME, Box, InpaintResult, inpaint_text
from app.security import CLIENT_HEADER

router = APIRouter()

MAX_BOXES = 200


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class InpaintResponse(CamelModel):
    engine: str
    image: str
    width: int
    height: int
    background: tuple[int, int, int]
    mask_ratio: float
    elapsed_ms: float
    bubbles: list[tuple[int, int, int, int] | None]


def parse_boxes(raw: str) -> list[Box]:
    """'1,2,30,40;5,6,7,8' → [(1, 2, 30, 40), (5, 6, 7, 8)]. Sai định dạng → ValueError."""
    boxes: list[Box] = []
    for part in raw.split(";"):
        part = part.strip()
        if part == "":
            continue
        numbers = [int(float(n)) for n in part.split(",")]  # chấp nhận "12.0" (JSON số thực)
        if len(numbers) != 4 or any(n < 0 for n in numbers):
            raise ValueError(f"Khung '{part}' phải có đúng 4 số không âm x1,y1,x2,y2.")
        boxes.append((numbers[0], numbers[1], numbers[2], numbers[3]))
    if len(boxes) > MAX_BOXES:
        raise ValueError(f"Tối đa {MAX_BOXES} khung.")
    return boxes


@router.post(
    "/inpaint",
    response_model=InpaintResponse,
    summary="Xoá chữ gốc trong ảnh một vùng",
    openapi_extra=IMAGE_BODY_OPENAPI,
)
async def inpaint(
    request: Request,
    boxes: Annotated[str, Query(description="Khung dòng chữ x1,y1,x2,y2 ngăn bằng ';' (lines[].box của /ocr)")],
    client: Annotated[str, Header(alias=CLIENT_HEADER, description='Luôn là "extension"')],
) -> InpaintResponse:
    try:
        parsed = parse_boxes(boxes)
    except ValueError as err:
        raise HTTPException(422, f"Tham số boxes không hợp lệ: {err}") from err

    image = await read_image_body(request)
    def work() -> tuple[InpaintResult, list[Box | None]]:
        result = inpaint_text(image, parsed)
        return result, find_bubbles(result.image, parsed)

    result, bubbles = await run_in_threadpool(work)

    ok, encoded = cv2.imencode(".png", result.image)
    if not ok:
        raise HTTPException(500, "Không mã hoá được ảnh kết quả.")
    height, width = result.image.shape[:2]
    return InpaintResponse(
        engine=ENGINE_NAME,
        image="data:image/png;base64," + base64.b64encode(encoded.tobytes()).decode("ascii"),
        width=width,
        height=height,
        background=result.background,
        mask_ratio=round(result.mask_ratio, 4),
        elapsed_ms=round(result.elapsed_ms, 1),
        bubbles=bubbles,
    )
