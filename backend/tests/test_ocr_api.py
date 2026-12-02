"""
Test POST /ocr.

- Phần lớn dùng FakeEngine (trả kết quả cố định ngay lập tức) → test nhanh, không cần
  model, chỉ kiểm tra phần API: kiểm tra đầu vào, mã lỗi, định dạng JSON.
- 1 test cuối dùng PaddleOCR thật trên ảnh mẫu (bỏ qua nếu chưa tải model).
"""

from pathlib import Path

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.ocr.types import Lang, OcrLine, OcrResult
from app.security import CLIENT_HEADER, CLIENT_HEADER_VALUE
from app.translate.service import Translator

BASE_URL = "http://127.0.0.1:8000"
SAMPLES_DIR = Path(__file__).resolve().parents[2] / "test-pages" / "ocr-samples"


class FakeEngine:
    name = "fake"

    def __init__(self) -> None:
        self.calls: list[tuple[tuple[int, ...], Lang]] = []

    def recognize(self, image: np.ndarray, lang: Lang) -> OcrResult:
        self.calls.append((image.shape, lang))
        return OcrResult(
            lang=lang,
            lines=[OcrLine(text="おはよう！", score=0.98765, box=(1, 2, 30, 40))],
            elapsed_ms=12.345,
        )


def png_bytes(width: int = 60, height: int = 40) -> bytes:
    image = np.full((height, width, 3), 255, dtype=np.uint8)
    ok, encoded = cv2.imencode(".png", image)
    assert ok
    return encoded.tobytes()


def post_ocr(client: TestClient, body: bytes, lang: str = "ja", content_type: str = "image/png", **headers: str):  # type: ignore[no-untyped-def]
    return client.post(
        f"/ocr?lang={lang}",
        content=body,
        headers={CLIENT_HEADER: CLIENT_HEADER_VALUE, "Content-Type": content_type, **headers},
    )


@pytest.fixture
def fake() -> FakeEngine:
    return FakeEngine()


@pytest.fixture
def client(fake: FakeEngine) -> TestClient:
    return TestClient(create_app(ocr_engine=fake, translator=Translator([])), base_url=BASE_URL)


def test_ocr_returns_camel_case_json(client: TestClient, fake: FakeEngine) -> None:
    response = post_ocr(client, png_bytes(60, 40))
    assert response.status_code == 200
    assert response.json() == {
        "lang": "ja",
        "engine": "fake",
        "text": "おはよう！",
        "elapsedMs": 12.3,
        "image": {"width": 60, "height": 40},
        "lines": [{"text": "おはよう！", "score": 0.9877, "box": [1, 2, 30, 40]}],
        "blocks": [{"box": [1, 2, 30, 40], "lines": [0], "vertical": False}],
    }
    # Engine nhận ảnh BGR 3 kênh đúng kích thước (cao, rộng, 3) và đúng ngôn ngữ.
    assert fake.calls == [((40, 60, 3), "ja")]


def test_ocr_requires_extension_header(client: TestClient) -> None:
    response = client.post("/ocr?lang=ja", content=png_bytes(), headers={"Content-Type": "image/png"})
    assert response.status_code == 403


def test_ocr_rejects_unknown_language(client: TestClient) -> None:
    assert post_ocr(client, png_bytes(), lang="fr").status_code == 422


def test_ocr_rejects_wrong_content_type(client: TestClient) -> None:
    assert post_ocr(client, png_bytes(), content_type="text/plain").status_code == 415


def test_ocr_rejects_garbage_bytes(client: TestClient) -> None:
    response = post_ocr(client, b"definitely not an image")
    assert response.status_code == 400
    assert "Không đọc được ảnh" in response.json()["detail"]


def test_ocr_rejects_huge_dimensions(client: TestClient) -> None:
    response = post_ocr(client, png_bytes(width=5000, height=10))
    assert response.status_code == 400
    assert "quá lớn" in response.json()["detail"]


def test_ocr_rejects_body_over_10_mb(client: TestClient) -> None:
    assert post_ocr(client, b"\0" * (10 * 1024 * 1024 + 1)).status_code == 413


def test_openapi_documents_image_body(client: TestClient) -> None:
    body = client.get("/openapi.json").json()["paths"]["/ocr"]["post"]["requestBody"]["content"]
    assert "image/png" in body


@pytest.mark.skipif(
    not (Path.home() / ".paddlex" / "official_models" / "PP-OCRv6_medium_rec").exists(),
    reason="Chưa tải model PaddleOCR",
)
def test_ocr_with_real_paddle_engine() -> None:
    real_client = TestClient(create_app(), base_url=BASE_URL)  # engine mặc định = PaddleOCR
    response = post_ocr(real_client, (SAMPLES_DIR / "ja_vertical.png").read_bytes())
    assert response.status_code == 200
    body = response.json()
    assert body["engine"] == "paddleocr"
    assert [line["text"] for line in body["lines"]] == ["おはよう！", "元気？"]
    assert body["image"] == {"width": 200, "height": 260}
