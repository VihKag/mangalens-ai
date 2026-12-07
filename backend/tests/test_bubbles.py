"""Test tìm lòng bong bóng (2026-12-03): ảnh tự vẽ, chạy trên ảnh đã xoá chữ như ở /inpaint."""

import cv2
import numpy as np

from app.inpaint.bubbles import find_bubbles, inner_rect
from app.inpaint.opencv_inpaint import inpaint_text


def page_with_bubble() -> tuple[np.ndarray, list[tuple[int, int, int, int]]]:
    """Trang xám nhạt 400×300, bong bóng elip trắng viền đen ở giữa, chữ dọc hẹp (2 cột) bên trong."""
    image = np.full((300, 400, 3), 200, np.uint8)
    cv2.ellipse(image, (200, 150), (120, 90), 0, 0, 360, (255, 255, 255), -1)
    cv2.ellipse(image, (200, 150), (120, 90), 0, 0, 360, (0, 0, 0), 3)
    boxes = []
    for x in (205, 180):
        cv2.rectangle(image, (x, 100), (x + 12, 200), (0, 0, 0), -1)  # "cột chữ"
        boxes.append((x - 2, 98, x + 14, 202))
    return image, boxes


def test_text_in_elliptic_bubble_gets_inner_rect_much_wider_than_text() -> None:
    image, boxes = page_with_bubble()
    cleaned = inpaint_text(image, boxes).image
    found = find_bubbles(cleaned, boxes)
    assert found[0] is not None and found[0] == found[1]  # hai cột cùng một bong bóng
    x1, y1, x2, y2 = found[0]
    # Nằm trọn trong elip (tâm 200,150; bán trục 120×90) và rộng hơn nhiều so với 2 cột chữ (~50 px).
    for x, y in ((x1, y1), (x2, y1), (x1, y2), (x2, y2)):
        assert ((x - 200) / 120) ** 2 + ((y - 150) / 90) ** 2 <= 1.0
    assert x2 - x1 > 120 and y2 - y1 > 80
    assert x1 < 180 and x2 > 220  # bao quanh chỗ chữ cũ


def test_leftover_specks_do_not_squeeze_the_inner_rect() -> None:
    """Vết chữ cũ sót lại sau inpaint (chấm xám lấm tấm) đục lỗ mảng loang — vẫn phải ra lòng bong bóng rộng,
    không bị bóp thành cột hẹp quanh tâm (lỗi thấy trên trang PDF 1800 px)."""
    image, boxes = page_with_bubble()
    cleaned = inpaint_text(image, boxes).image
    rng = np.random.default_rng(3)
    for x, y in zip(rng.integers(150, 250, 40), rng.integers(90, 210, 40)):
        if abs(int(x) - 200) > 6:  # chừa tâm cho hạt giống loang
            cleaned[y : y + 2, x : x + 2] = 190
    x1, y1, x2, y2 = find_bubbles(cleaned, boxes)[0] or (0, 0, 0, 0)
    assert x2 - x1 > 120 and y2 - y1 > 80


def test_text_on_open_page_or_texture_has_no_bubble() -> None:
    # Nền mở: cả ảnh trắng, chữ ở giữa → không có viền bong bóng.
    open_page = np.full((200, 300, 3), 255, np.uint8)
    assert find_bubbles(open_page, [(100, 80, 200, 120)]) == [None]
    # Nền nhiễu (screentone/tranh): loang không phủ được khung chữ.
    rng = np.random.default_rng(0)
    noisy = rng.integers(0, 255, (200, 300, 3), dtype=np.uint8)
    assert find_bubbles(noisy, [(100, 80, 200, 120)]) == [None]


def test_tight_crop_inside_one_bubble_is_open_so_none() -> None:
    """User khoanh sát lòng bong bóng → mảng loang chạm mọi cạnh → None (extension dùng khung cũ, vốn đã ≈ cả vùng)."""
    crop = np.full((80, 160, 3), 255, np.uint8)
    assert find_bubbles(crop, [(40, 30, 120, 50)]) == [None]


def test_inner_rect_of_rectangle_is_itself() -> None:
    component = np.zeros((50, 80), bool)
    component[10:40, 20:70] = True
    assert inner_rect(component) == (20, 10, 70, 40)
