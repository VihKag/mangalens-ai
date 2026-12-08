"""
Khởi tạo ứng dụng FastAPI.

Dùng "app factory" (create_app) thay vì tạo app ở mức module: test có thể tạo
app mới, sạch cho mỗi lần chạy; sau này dễ truyền cấu hình khác vào.
"""

import truststore
from fastapi import FastAPI
from starlette.middleware.trustedhost import TrustedHostMiddleware

from app import __version__
from app.api import health, inpaint, ocr, translate
from app.env import load_env_file
from app.ocr.base import OcrEngine
from app.security import RequireClientHeaderMiddleware, SecuritySettings, load_security_settings
from app.translate.providers import providers_from_env
from app.translate.service import Translator

# HTTPS ra ngoài (tải model OCR, gọi LLM) dùng kho chứng chỉ Windows — máy có Avast giả chứng chỉ.
truststore.inject_into_ssl()


def create_app(
    ocr_engine: OcrEngine | None = None,
    translator: Translator | None = None,
    security: SecuritySettings | None = None,
) -> FastAPI:
    """
    `ocr_engine`, `translator`, `security`: truyền bản giả khi test.
    Mặc định: PaddleOCR + LLM theo backend/.env (hoặc biến môi trường) + bảo vệ theo app/security.py.
    """
    if translator is None:
        load_env_file()  # backend/.env → GROQ_API_KEY, GEMINI_API_KEY, MANGALENS_ACCESS_TOKEN…
    if security is None:
        security = load_security_settings()

    app = FastAPI(
        title="MangaLens AI backend",
        version=__version__,
        description="OCR + dịch cho extension MangaLens AI (local, hoặc cloud có token).",
    )

    # Middleware thêm SAU sẽ chạy TRƯỚC → kiểm Host trước, rồi mới kiểm header + token.
    app.add_middleware(RequireClientHeaderMiddleware, access_token=security.access_token)
    app.add_middleware(TrustedHostMiddleware, allowed_hosts=list(security.allowed_hosts))
    app.state.access_token = security.access_token  # /health báo token extension gửi có đúng không

    # CỐ Ý không thêm CORSMiddleware: extension (background) không cần CORS,
    # còn trang web lạ thì ta MUỐN trình duyệt chặn (xem app/security.py).

    if ocr_engine is None:
        # Import ở đây: tạo PaddleOcrEngine rất nhẹ (model chỉ nạp khi đọc ảnh đầu tiên),
        # nhưng import module kéo theo numpy/truststore — test với engine giả không cần.
        from app.ocr.paddle_engine import PaddleOcrEngine

        ocr_engine = PaddleOcrEngine()
    # app.state: chỗ lưu đối tượng dùng chung cho mọi request (api/ocr.py: get_ocr_engine).
    app.state.ocr_engine = ocr_engine

    if translator is None:
        translator = Translator(providers_from_env())
    app.state.translator = translator

    app.include_router(health.router)
    app.include_router(ocr.router)
    app.include_router(translate.router)
    app.include_router(inpaint.router)
    return app


app = create_app()
