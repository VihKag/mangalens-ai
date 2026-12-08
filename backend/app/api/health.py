"""GET /health — extension gọi để biết backend có đang chạy (bước 1.8: bg:healthCheck)."""

from importlib.util import find_spec
from typing import Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel

from app import __version__
from app.security import TOKEN_HEADER, token_matches

router = APIRouter()


class HealthResponse(BaseModel):
    status: Literal["ok"]
    service: str
    version: str
    # Thư viện OCR đã cài chưa (model tải lần đầu khi đọc ảnh — xem app/ocr/paddle_engine.py).
    ocr: Literal["installed", "not-installed"]
    # Provider LLM đã có key (theo thứ tự thử), vd. ["groq", "gemini"]; rỗng = chưa dịch được.
    translators: list[str]
    # Backend trên cloud cần token (app/security.py): extension biết ngay token nhập trong Cài đặt có đúng không.
    auth: Literal["not-required", "ok", "invalid"]


@router.get("/health", response_model=HealthResponse)
def health(request: Request) -> HealthResponse:
    # find_spec chỉ kiểm tra gói có tồn tại, KHÔNG import (import paddleocr mất vài giây).
    ocr = "installed" if find_spec("paddleocr") is not None else "not-installed"
    translator = getattr(request.app.state, "translator", None)
    names = [provider.name for provider in translator.providers] if translator is not None else []
    expected: str | None = getattr(request.app.state, "access_token", None)
    if expected is None:
        auth: Literal["not-required", "ok", "invalid"] = "not-required"
    else:
        auth = "ok" if token_matches(expected, request.headers.get(TOKEN_HEADER)) else "invalid"
    return HealthResponse(
        status="ok", service="mangalens-backend", version=__version__, ocr=ocr, translators=names, auth=auth
    )


@router.get("/", include_in_schema=False)
def root() -> dict[str, str]:
    """Trang gốc (vd. khung xem trước của Hugging Face Space) — chỉ chỉ đường, không lộ gì."""
    return {"service": "mangalens-backend", "health": "/health", "docs": "/docs"}
