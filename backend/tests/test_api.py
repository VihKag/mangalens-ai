"""Test backend bằng TestClient: gọi app trực tiếp trong bộ nhớ, không cần mở cổng mạng."""

from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.main import create_app
from app.security import CLIENT_HEADER, CLIENT_HEADER_VALUE, SecuritySettings
from app.translate.service import Translator

# TestClient mặc định gửi Host "testserver" → phải đặt base_url là 127.0.0.1 cho khớp TrustedHost.
BASE_URL = "http://127.0.0.1:8000"
EXTENSION_HEADERS = {CLIENT_HEADER: CLIENT_HEADER_VALUE}


class NoOcrEngine:
    """Test API chung không cần OCR thật → engine rỗng, không nạp Paddle."""

    name = "none"

    def recognize(self, image, lang):  # type: ignore[no-untyped-def]
        raise AssertionError("không được gọi OCR trong test này")


def make_client() -> TestClient:
    app: FastAPI = create_app(ocr_engine=NoOcrEngine(), translator=Translator([]), security=SecuritySettings())

    # Endpoint giả, để kiểm tra lớp bảo vệ trước khi có /ocr thật (Phase 4.3).
    @app.post("/_test/protected")
    def protected() -> dict[str, bool]:
        return {"ok": True}

    return TestClient(app, base_url=BASE_URL)


def test_health_ok_without_header() -> None:
    response = make_client().get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["service"] == "mangalens-backend"
    assert body["ocr"] in ("installed", "not-installed")


def test_protected_endpoint_rejects_missing_header() -> None:
    response = make_client().post("/_test/protected")
    assert response.status_code == 403
    assert CLIENT_HEADER in response.json()["detail"]


def test_protected_endpoint_rejects_wrong_header() -> None:
    response = make_client().post("/_test/protected", headers={CLIENT_HEADER: "evil-page"})
    assert response.status_code == 403


def test_protected_endpoint_accepts_extension_header() -> None:
    response = make_client().post("/_test/protected", headers=EXTENSION_HEADERS)
    assert response.status_code == 200
    assert response.json() == {"ok": True}


def test_dns_rebinding_host_is_rejected() -> None:
    # Trang evil.com trỏ DNS về 127.0.0.1 → request mang Host: evil.com
    response = make_client().get("/health", headers={"Host": "evil.com"})
    assert response.status_code == 400


def test_localhost_host_is_allowed() -> None:
    response = make_client().get("/health", headers={"Host": "localhost:8000"})
    assert response.status_code == 200


def test_api_docs_are_public() -> None:
    client = make_client()
    assert client.get("/docs").status_code == 200
    assert client.get("/openapi.json").json()["info"]["title"] == "MangaLens AI backend"


def test_no_cors_headers_are_sent() -> None:
    # Trang web lạ gửi kèm Origin → backend KHÔNG được trả Access-Control-Allow-Origin.
    response = make_client().get("/health", headers={"Origin": "https://evil.example"})
    assert "access-control-allow-origin" not in response.headers
