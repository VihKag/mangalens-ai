"""
Khởi tạo ứng dụng FastAPI.

Dùng "app factory" (create_app) thay vì tạo app ở mức module: test có thể tạo
app mới, sạch cho mỗi lần chạy; sau này dễ truyền cấu hình khác vào.
"""

from fastapi import FastAPI
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app import __version__
from app.api import health, ocr
from app.ocr.base import OcrEngine
from app.security import ALLOWED_HOSTS, RequireClientHeaderMiddleware


def create_app(ocr_engine: OcrEngine | None = None) -> FastAPI:
    """`ocr_engine`: truyền engine giả khi test; mặc định dùng PaddleOCR."""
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

    if ocr_engine is None:
        # Import ở đây: tạo PaddleOcrEngine rất nhẹ (model chỉ nạp khi đọc ảnh đầu tiên),
        # nhưng import module kéo theo numpy/truststore — test với engine giả không cần.
        from app.ocr.paddle_engine import PaddleOcrEngine

        ocr_engine = PaddleOcrEngine()
    # app.state: chỗ lưu đối tượng dùng chung cho mọi request (api/ocr.py: get_ocr_engine).
    app.state.ocr_engine = ocr_engine

    app.include_router(health.router)
    app.include_router(ocr.router)
    return app


app = create_app()
