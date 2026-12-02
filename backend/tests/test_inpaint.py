"""Test xoá chữ (Phase 8.1): hàm OpenCV trên ảnh tự vẽ + API POST /inpaint (OCR giả)."""

import base64

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.api.inpaint import parse_boxes
from app.inpaint.opencv_inpaint import build_text_mask, inpaint_text
from app.main import create_app
from app.security import CLIENT_HEADER, CLIENT_HEADER_VALUE
from app.translate.service import Translator

BASE_URL = "http://127.0.0.1:8000"


def bubble(background: tuple[int, int, int] = (255, 255, 255)) -> tuple[np.ndarray, tuple[int, int, int, int]]:
    """Ảnh 200×120 nền đơn sắc, chữ đen 'ABC' — trả về ảnh BGR + khung chữ (x1, y1, x2, y2)."""
    image = np.full((120, 200, 3), background, dtype=np.uint8)
    cv2.putText(image, "ABC", (50, 75), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (0, 0, 0), 3, cv2.LINE_AA)
    return image, (48, 40, 150, 80)


def test_text_on_flat_background_is_removed() -> None:
    image, box = bubble((250, 250, 250))
    result = inpaint_text(image, [box])
    assert result.image.shape == image.shape
    # Chỗ chữ cũ giờ gần như đồng màu nền (sai lệch tối đa rất nhỏ).
    x1, y1, x2, y2 = box
    diff = np.abs(result.image[y1:y2, x1:x2].astype(int) - 250)
    assert diff.max() <= 12
    assert result.background == (250, 250, 250)
    # Chỉ tô nét chữ (+ viền), không tô cả khung.
    assert 0 < result.mask_ratio < 0.1


def test_pixels_outside_boxes_are_untouched() -> None:
    image, box = bubble()
    cv2.circle(image, (20, 20), 8, (0, 0, 255), -1)  # chi tiết ngoài khung chữ
    result = inpaint_text(image, [box])
    assert np.array_equal(result.image[:30, :30], image[:30, :30])


def test_noisy_background_masks_whole_box() -> None:
    rng = np.random.default_rng(0)
    image = rng.integers(0, 256, (120, 200, 3), dtype=np.uint8)  # "screentone" cực nhiễu
    mask, _ = build_text_mask(image, [(48, 40, 150, 80)])
    # Cả khung (đã nới) đều bị mask.
    assert mask[40:80, 48:150].all()


def test_no_boxes_returns_copy() -> None:
    image, _ = bubble()
    result = inpaint_text(image, [])
    assert result.mask_ratio == 0
    assert np.array_equal(result.image, image)


def test_reversed_and_out_of_range_boxes_are_clamped() -> None:
    image, _ = bubble()
    mask, _ = build_text_mask(image, [(150, 80, 48, 40), (190, 110, 900, 900)])
    assert mask.shape == (120, 200)
    assert mask.any()


def test_parse_boxes() -> None:
    assert parse_boxes("1,2,30,40; 5,6,7.0,8;") == [(1, 2, 30, 40), (5, 6, 7, 8)]
    assert parse_boxes("") == []
    with pytest.raises(ValueError):
        parse_boxes("1,2,3")
    with pytest.raises(ValueError):
        parse_boxes("1,-2,3,4")
    with pytest.raises(ValueError):
        parse_boxes("a,b,c,d")


@pytest.fixture
def client() -> TestClient:
    class NoOcr:
        name = "none"

        def recognize(self, image, lang):  # type: ignore[no-untyped-def]
            raise AssertionError("không dùng OCR")

    return TestClient(create_app(ocr_engine=NoOcr(), translator=Translator([])), base_url=BASE_URL)


def post_inpaint(client: TestClient, body: bytes, boxes: str, **headers: str):  # type: ignore[no-untyped-def]
    return client.post(
        "/inpaint",
        params={"boxes": boxes},
        content=body,
        headers={CLIENT_HEADER: CLIENT_HEADER_VALUE, "Content-Type": "image/png", **headers},
    )


def png(image: np.ndarray) -> bytes:
    ok, encoded = cv2.imencode(".png", image)
    assert ok
    return encoded.tobytes()


def test_api_returns_cleaned_png_data_url(client: TestClient) -> None:
    image, box = bubble()
    response = post_inpaint(client, png(image), ",".join(map(str, box)))
    assert response.status_code == 200
    body = response.json()
    assert body["engine"] == "opencv-telea"
    assert (body["width"], body["height"]) == (200, 120)
    assert body["background"] == [255, 255, 255]
    assert 0 < body["maskRatio"] < 0.1
    assert isinstance(body["elapsedMs"], float)
    prefix = "data:image/png;base64,"
    assert body["image"].startswith(prefix)
    decoded = cv2.imdecode(np.frombuffer(base64.b64decode(body["image"][len(prefix) :]), np.uint8), cv2.IMREAD_COLOR)
    assert decoded.shape == image.shape
    assert decoded[40:80, 48:150].min() >= 240  # chữ đen đã biến mất


def test_api_rejects_bad_boxes(client: TestClient) -> None:
    image, _ = bubble()
    response = post_inpaint(client, png(image), "1,2,3")
    assert response.status_code == 422
    assert "boxes" in response.json()["detail"]


def test_api_requires_boxes_and_header(client: TestClient) -> None:
    image, _ = bubble()
    no_boxes = client.post(
        "/inpaint", content=png(image), headers={CLIENT_HEADER: CLIENT_HEADER_VALUE, "Content-Type": "image/png"}
    )
    assert no_boxes.status_code == 422
    no_header = client.post("/inpaint?boxes=1,2,3,4", content=png(image), headers={"Content-Type": "image/png"})
    assert no_header.status_code == 403


def test_api_rejects_non_image(client: TestClient) -> None:
    assert post_inpaint(client, b"nope", "1,2,3,4").status_code == 400
    assert post_inpaint(client, b"nope", "1,2,3,4", **{"Content-Type": "text/plain"}).status_code == 415
