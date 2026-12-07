"""Test xoá chữ (Phase 8.1): hàm OpenCV trên ảnh tự vẽ + API POST /inpaint (OCR giả)."""

import base64

import cv2
import numpy as np
import pytest
from fastapi.testclient import TestClient

from app.api.inpaint import parse_boxes
from app.inpaint.opencv_inpaint import build_text_mask, find_period, inpaint_text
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


def test_upscaled_text_leaves_no_ghost_strokes() -> None:
    # Trang PDF vẽ ở 1800 px = ảnh phóng to ~3 lần: viền răng cưa của chữ dày ~3 lần.
    # Nới mask cố định 2 px để lại "bóng ma" nét chữ mờ (làm hỏng cả bước tìm bong bóng).
    small, (x1, y1, x2, y2) = bubble((250, 250, 250))
    image = cv2.resize(small, None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
    box = (x1 * 3, y1 * 3, x2 * 3, y2 * 3)
    result = inpaint_text(image, [box])
    diff = np.abs(result.image[box[1] : box[3], box[0] : box[2]].astype(int) - 250)
    assert diff.max() <= 16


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
    assert body["bubbles"] == [None]  # chữ trên nền trắng mở (không viền bong bóng)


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


def test_bubble_outline_in_padding_is_kept() -> None:
    """Viền bong bóng lọt vào lề khung (đã nới) nhưng nằm ngoài khung OCR → không bị xoá."""
    image = np.full((120, 200, 3), 255, dtype=np.uint8)
    cv2.putText(image, "ABC", (50, 75), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (0, 0, 0), 3, cv2.LINE_AA)
    cv2.line(image, (0, 36), (199, 36), (0, 0, 0), 2)  # "viền" ngay trên khung chữ
    box = (48, 40, 150, 80)  # lề nới ≥ 3 px → chạm đường viền ở y=35–37
    result = inpaint_text(image, [box])
    assert np.array_equal(result.image[35:38], image[35:38])  # viền còn nguyên
    assert result.image[45:75, 52:145].min() >= 200  # chữ đã xoá


def test_light_art_lines_are_not_text() -> None:
    """Nét tranh nhạt (xám 150) đi qua khung chữ đen không bị coi là chữ."""
    image = np.full((120, 200, 3), 245, dtype=np.uint8)
    for x in range(0, 200, 12):
        cv2.line(image, (x, 0), (x, 119), (150, 150, 150), 1)
    cv2.putText(image, "ABC", (50, 75), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (0, 0, 0), 3, cv2.LINE_AA)
    mask, _ = build_text_mask(image, [(48, 40, 150, 80)])
    # Cột x=144 không có chữ (chữ kết thúc trước ~x=140) → nét tranh ở đó không bị mask.
    assert not mask[42:78, 144].any()
    assert mask[45:75, 52:140].any()


def tone(height: int = 120, width: int = 240) -> np.ndarray:
    """Screentone: chấm xám cách nhau 6 px, hàng so le (chu kỳ thật (3, 6) hoặc (6, 0))."""
    image = np.full((height, width, 3), 255, dtype=np.uint8)
    for y in range(0, height, 6):
        for x in range(3 * ((y // 6) % 2), width, 6):
            cv2.circle(image, (x + 1, y + 1), 1, (90, 90, 90), -1)
    return image


def test_find_period_on_screentone_and_none_on_noise() -> None:
    gray = cv2.cvtColor(tone(), cv2.COLOR_BGR2GRAY)
    known = np.ones(gray.shape, dtype=bool)
    period = find_period(gray, known)
    assert period is not None
    dx, dy = period
    # Dời đúng 1 chu kỳ thì ảnh trùng khớp.
    assert np.array_equal(gray[dy:, max(0, dx) : 240 + min(0, dx)], gray[: 120 - dy, max(0, -dx) : 240 - max(0, dx)])

    flat = np.full((60, 60), 200, dtype=np.uint8)
    assert find_period(flat, np.ones(flat.shape, dtype=bool)) is None
    noise = np.random.default_rng(1).integers(0, 256, (80, 80), dtype=np.uint8)
    assert find_period(noise, np.ones(noise.shape, dtype=bool)) is None


def test_text_on_screentone_is_refilled_with_tone() -> None:
    clean = tone()
    image = clean.copy()
    cv2.putText(image, "ABC", (60, 75), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (255, 255, 255), 9)  # viền trắng
    cv2.putText(image, "ABC", (60, 75), cv2.FONT_HERSHEY_SIMPLEX, 1.4, (0, 0, 0), 3)
    result = inpaint_text(image, [(58, 40, 160, 80)])
    bad = np.abs(result.image.astype(int) - clean).max(axis=2) > 40
    assert np.count_nonzero(bad) < 0.02 * np.count_nonzero(np.abs(image.astype(int) - clean).max(axis=2) > 40)
