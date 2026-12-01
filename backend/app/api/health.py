"""GET /health — extension gọi để biết backend có đang chạy (bước 1.8: bg:healthCheck)."""

from typing import Literal

from fastapi import APIRouter
from pydantic import BaseModel

from app import __version__

router = APIRouter()


class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: str
    version: str
    # Trạng thái OCR engine — "not-installed" cho tới Phase 4.2.
    ocr: Literal["ready", "not-installed"]


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    return HealthResponse(status="ok", service="mangalens-backend", version=__version__, ocr="not-installed")
