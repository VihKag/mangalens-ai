"""GET /health — extension gọi để biết backend có đang chạy (bước 1.8: bg:healthCheck)."""

from importlib.util import find_spec
from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel

from app import __version__

router = APIRouter()


class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: str
    version: str
    # Thư viện OCR đã cài chưa (model tải lần đầu khi đọc ảnh — xem app/ocr/paddle_engine.py).
    ocr: Literal["installed", "not-installed"]


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    # find_spec chỉ kiểm tra gói có tồn tại, KHÔNG import (import paddleocr mất vài giây).
    ocr = "installed" if find_spec("paddleocr") is not None else "not-installed"
    return HealthResponse(status="ok", service="mangalens-backend", version=__version__, ocr=ocr)
