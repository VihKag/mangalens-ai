"""
Bảo vệ backend khỏi người / trang web lạ (Phase 4.1; chạy trên cloud: 2026-12-03).

Chạy LOCAL (mặc định) — backend ở http://127.0.0.1:8000. BẤT KỲ trang web nào bạn mở
trong Chrome cũng có thể chạy `fetch("http://127.0.0.1:8000/ocr", …)` và "đốt" quota LLM.
Hai lớp bảo vệ:

1. Header bắt buộc `X-MangaLens-Client: extension` (mọi endpoint trừ PUBLIC_PATHS).
   Trang web muốn gửi header tự đặt → trình duyệt phải hỏi trước (CORS preflight);
   backend KHÔNG trả header CORS nào → trình duyệt chặn luôn request.
   Extension gọi từ background (có host_permissions) không bị CORS → gửi được.

2. Chỉ chấp nhận Host = 127.0.0.1 / localhost (TrustedHostMiddleware).
   Chặn "DNS rebinding": kẻ xấu trỏ tên miền evil.com về 127.0.0.1 để trình duyệt
   coi request là cùng origin (khi đó lớp 1 vô hiệu). Request kiểu đó mang
   Host: evil.com → bị từ chối.

Chạy trên CLOUD (Docker / Hugging Face Spaces — xem deploy/hf-space/) — ai trên Internet cũng
gọi được, không qua trình duyệt nên lớp 1 vô dụng. Thêm lớp 3:

3. Token bí mật `X-MangaLens-Token` (biến môi trường MANGALENS_ACCESS_TOKEN, ≥ 16 ký tự).
   Không dùng header Authorization vì Space riêng tư của Hugging Face đã dùng header đó.
   Mở Host ra ngoài 127.0.0.1 (MANGALENS_ALLOWED_HOSTS) mà KHÔNG có token → backend từ chối khởi động.
"""

import hmac
import os
from dataclasses import dataclass

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import Response
from starlette.types import ASGIApp

CLIENT_HEADER = "X-MangaLens-Client"
CLIENT_HEADER_VALUE = "extension"
TOKEN_HEADER = "X-MangaLens-Token"
LOCAL_HOSTS = ("127.0.0.1", "localhost")
MIN_TOKEN_LENGTH = 16

# Không cần header / token: chỉ đọc, không tốn tài nguyên.
#   /, /health     — trạng thái backend
#   /docs, /redoc  — trang tài liệu API tự sinh của FastAPI (mở bằng trình duyệt để học/thử API)
#   /openapi.json  — dữ liệu mà /docs dùng
PUBLIC_PATHS = {"/", "/health", "/docs", "/docs/oauth2-redirect", "/redoc", "/openapi.json"}


@dataclass(frozen=True)
class SecuritySettings:
    allowed_hosts: tuple[str, ...] = LOCAL_HOSTS
    # None = không yêu cầu token (chỉ hợp lệ khi allowed_hosts là máy local).
    access_token: str | None = None


def load_security_settings() -> SecuritySettings:
    """MANGALENS_ALLOWED_HOSTS (phân cách bằng dấu phẩy, "*" = mọi host) + MANGALENS_ACCESS_TOKEN."""
    hosts_env = os.environ.get("MANGALENS_ALLOWED_HOSTS", "").strip()
    hosts = tuple(host.strip() for host in hosts_env.split(",") if host.strip()) if hosts_env else LOCAL_HOSTS
    token = os.environ.get("MANGALENS_ACCESS_TOKEN", "").strip() or None
    return validate_security_settings(SecuritySettings(allowed_hosts=hosts, access_token=token))


def validate_security_settings(settings: SecuritySettings) -> SecuritySettings:
    """Từ chối cấu hình mở ra Internet mà không có token đủ dài (ASCII only: console cp950)."""
    if settings.access_token is not None and len(settings.access_token) < MIN_TOKEN_LENGTH:
        raise RuntimeError(f"MANGALENS_ACCESS_TOKEN must be at least {MIN_TOKEN_LENGTH} characters")
    is_public = any(host not in LOCAL_HOSTS for host in settings.allowed_hosts)
    if is_public and settings.access_token is None:
        raise RuntimeError(
            "MANGALENS_ALLOWED_HOSTS opens the backend beyond 127.0.0.1: set MANGALENS_ACCESS_TOKEN "
            "(any process on the Internet could otherwise spend your LLM quota)"
        )
    return settings


def token_matches(expected: str, given: str | None) -> bool:
    # compare_digest: thời gian so sánh không lộ token đúng tới ký tự thứ mấy.
    return given is not None and hmac.compare_digest(expected.encode("utf-8"), given.encode("utf-8"))


class RequireClientHeaderMiddleware(BaseHTTPMiddleware):
    def __init__(self, app: ASGIApp, access_token: str | None = None) -> None:
        super().__init__(app)
        self.access_token = access_token

    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        if request.url.path in PUBLIC_PATHS:
            return await call_next(request)
        if request.headers.get(CLIENT_HEADER) != CLIENT_HEADER_VALUE:
            return JSONResponse(
                status_code=403,
                content={"detail": f"Thiếu header {CLIENT_HEADER} — chỉ extension MangaLens được gọi API này."},
            )
        if self.access_token is not None and not token_matches(self.access_token, request.headers.get(TOKEN_HEADER)):
            return JSONResponse(
                status_code=401,
                content={"detail": "Sai hoặc thiếu token truy cập — nhập token của backend trong ⚙ Cài đặt."},
            )
        return await call_next(request)
