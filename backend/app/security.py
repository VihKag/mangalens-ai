"""
Bảo vệ backend local khỏi TRANG WEB LẠ (Phase 4.1).

Vấn đề: backend chạy ở http://127.0.0.1:8000. BẤT KỲ trang web nào bạn mở trong
Chrome cũng có thể chạy JavaScript `fetch("http://127.0.0.1:8000/ocr", …)`.
Từ Phase 5, mỗi lần gọi /translate tốn quota LLM miễn phí của bạn → một trang
xấu có thể "đốt" hết quota mà bạn không biết.

Hai lớp bảo vệ:

1. Header bắt buộc `X-MangaLens-Client: extension` (mọi endpoint trừ /health).
   Trang web muốn gửi header tự đặt → trình duyệt phải hỏi trước (CORS preflight);
   backend KHÔNG trả header CORS nào → trình duyệt chặn luôn request.
   Extension gọi từ background (có host_permissions) không bị CORS → gửi được.

2. Chỉ chấp nhận Host = 127.0.0.1 / localhost (TrustedHostMiddleware).
   Chặn "DNS rebinding": kẻ xấu trỏ tên miền evil.com về 127.0.0.1 để trình duyệt
   coi request là cùng origin (khi đó lớp 1 vô hiệu). Request kiểu đó mang
   Host: evil.com → bị từ chối.

Giới hạn: chương trình KHÁC chạy trên chính máy bạn vẫn gọi được (không phải trình duyệt
nên không bị CORS) — chấp nhận được với một công cụ cá nhân chạy local.
"""

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware, RequestResponseEndpoint
from starlette.responses import Response

CLIENT_HEADER = "X-MangaLens-Client"
CLIENT_HEADER_VALUE = "extension"
ALLOWED_HOSTS = ["127.0.0.1", "localhost"]

# Không cần header: chỉ đọc, không tốn tài nguyên.
#   /health        — trạng thái backend
#   /docs, /redoc  — trang tài liệu API tự sinh của FastAPI (mở bằng trình duyệt để học/thử API)
#   /openapi.json  — dữ liệu mà /docs dùng
PUBLIC_PATHS = {"/health", "/docs", "/docs/oauth2-redirect", "/redoc", "/openapi.json"}


class RequireClientHeaderMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next: RequestResponseEndpoint) -> Response:
        if request.url.path not in PUBLIC_PATHS and request.headers.get(CLIENT_HEADER) != CLIENT_HEADER_VALUE:
            return JSONResponse(
                status_code=403,
                content={"detail": f"Thiếu header {CLIENT_HEADER} — chỉ extension MangaLens được gọi API này."},
            )
        return await call_next(request)
