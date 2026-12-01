"""
Khởi tạo ứng dụng FastAPI.

Dùng "app factory" (create_app) thay vì tạo app ở mức module: test có thể tạo
app mới, sạch cho mỗi lần chạy; sau này dễ truyền cấu hình khác vào.
"""

from fastapi import FastAPI
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app import __version__
from app.api import health
from app.security import ALLOWED_HOSTS, RequireClientHeaderMiddleware


def create_app() -> FastAPI:
    app = FastAPI(
        title="MangaLens AI backend",
        version=__version__,
        description="OCR + dịch cho extension MangaLens AI. Chỉ chạy trên máy local.",
    )

    # Middleware thêm SAU sẽ chạy TRƯỚC → kiểm Host trước, rồi mới kiểm header.
    app.add_middleware(RequireClientHeaderMiddleware)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=ALLOWED_HOSTS)

    # CỐ Ý không thêm CORSMiddleware: extension (background) không cần CORS,
    # còn trang web lạ thì ta MUỐN trình duyệt chặn (xem app/security.py).

    app.include_router(health.router)
    return app


app = create_app()
