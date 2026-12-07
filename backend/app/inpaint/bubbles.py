"""
Tìm lòng bong bóng thoại quanh mỗi dòng chữ (2026-12-03) — để extension vẽ bản dịch LẤP ĐẦY bong bóng
như bản scan dịch, thay vì chỉ trong khung chữ gốc (chữ gốc dọc/hẹp → bản dịch bị co rất nhỏ).

Chạy trên ảnh ĐÃ XOÁ CHỮ (inpaint_text): lòng bong bóng giờ gần như một màu.
  1. Loang màu (cv2.floodFill, so với màu điểm hạt giống ± FILL_TOLERANCE) từ tâm khung dòng.
  2. Bỏ nếu mảng loang không phải bong bóng:
       - không phủ được khung dòng (nền chuyển màu, screentone → loang bị chặn ngay);
       - quá rộng VÀ chạm ≥ 2 cạnh ảnh (chữ nằm trên nền trang/khung tranh mở, không có viền bong bóng).
  3. Hình chữ nhật lớn nhất nằm TRỌN trong mảng, quanh tâm hộp bao (bong bóng thường là elip).
Không tìm được → None: extension giữ cách cũ (khung chữ gốc nới ngang).
"""

import cv2
import numpy as np

Box = tuple[int, int, int, int]

FILL_TOLERANCE = 24  # lệch màu tối đa so với hạt giống (mỗi kênh, thang 0–255)
MIN_COVER = 0.9  # mảng loang phải phủ ≥ 90 % chiều ngang/dọc khung dòng
OPEN_AREA = 0.5  # rộng hơn 50 % ảnh + chạm ≥ 2 cạnh → nền mở, không phải bong bóng
INNER_MARGIN = 0.06  # chừa lề trong bong bóng (tỉ lệ cạnh ngắn) cho chữ không sát viền


def _component(image: np.ndarray, seed: tuple[int, int]) -> np.ndarray:
    height, width = image.shape[:2]
    mask = np.zeros((height + 2, width + 2), np.uint8)
    tolerance = (FILL_TOLERANCE,) * 3
    flags = 4 | cv2.FLOODFILL_FIXED_RANGE | cv2.FLOODFILL_MASK_ONLY | (255 << 8)
    cv2.floodFill(image, mask, seed, (0, 0, 0), tolerance, tolerance, flags)
    return mask[1:-1, 1:-1] > 0


def _fill_holes(component: np.ndarray) -> np.ndarray:
    """Lấp lỗ trong mảng loang: vết chữ cũ còn sót (lệch màu > FILL_TOLERANCE) đục lỗ lấm tấm giữa bong bóng,
    làm hình chữ nhật trong lòng bị bóp thành một cột hẹp. Bong bóng là một mảng liền không lỗ."""
    contours, _ = cv2.findContours(component.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    filled = np.zeros(component.shape, np.uint8)
    cv2.drawContours(filled, contours, -1, 1, thickness=cv2.FILLED)
    return filled > 0


def _covers(component: np.ndarray, box: Box) -> bool:
    x1, y1, x2, y2 = box
    patch = component[y1:y2, x1:x2]
    if patch.size == 0:
        return False
    cols = patch.any(axis=0).mean()
    rows = patch.any(axis=1).mean()
    return bool(cols >= MIN_COVER and rows >= MIN_COVER)


def _is_open(component: np.ndarray) -> bool:
    height, width = component.shape
    edges = sum(
        bool(edge.any()) for edge in (component[0, :], component[-1, :], component[:, 0], component[:, -1])
    )
    return edges >= 2 and component.sum() > OPEN_AREA * height * width


def inner_rect(component: np.ndarray) -> Box | None:
    """Hình chữ nhật diện tích lớn nhất nằm trọn trong mảng, đối xứng quanh tâm hộp bao (mở rộng dần lên/xuống)."""
    ys, xs = np.nonzero(component)
    if ys.size == 0:
        return None
    cy = (int(ys.min()) + int(ys.max())) // 2
    cx = (int(xs.min()) + int(xs.max())) // 2
    width = component.shape[1]

    def run(y: int) -> tuple[int, int] | None:
        row = component[y]
        if not row[cx]:
            return None
        gaps_left = np.nonzero(~row[:cx])[0]
        gaps_right = np.nonzero(~row[cx:])[0]
        left = int(gaps_left[-1]) + 1 if gaps_left.size else 0
        right = cx + int(gaps_right[0]) if gaps_right.size else width
        return left, right

    first = run(cy)
    if first is None:
        return None
    left, right = first
    best: Box = (left, cy, right, cy + 1)
    best_area = right - left
    top, bottom = cy, cy + 1
    while True:
        grown = False
        for y in (top - 1, bottom):
            if 0 <= y < component.shape[0]:
                span = run(y)
                if span is not None and span[1] - span[0] > 0:
                    left, right = max(left, span[0]), min(right, span[1])
                    if y < top:
                        top = y
                    else:
                        bottom = y + 1
                    grown = True
        if not grown or right <= left:
            break
        area = (right - left) * (bottom - top)
        if area > best_area:
            best, best_area = (left, top, right, bottom), area
    return best


def find_bubbles(cleaned: np.ndarray, boxes: list[Box]) -> list[Box | None]:
    """Mỗi khung dòng → khung chữ nhật trong lòng bong bóng chứa nó (pixel ảnh), hoặc None."""
    height, width = cleaned.shape[:2]
    found: list[Box | None] = []
    cache: dict[Box, Box | None] = {}  # các dòng cùng một bong bóng → loang một lần
    for box in boxes:
        x1, y1, x2, y2 = (int(v) for v in box)
        x1, x2 = sorted((max(0, min(width, x1)), max(0, min(width, x2))))
        y1, y2 = sorted((max(0, min(height, y1)), max(0, min(height, y2))))
        if x2 - x1 < 2 or y2 - y1 < 2:
            found.append(None)
            continue
        seed = ((x1 + x2) // 2, (y1 + y2) // 2)
        component = _fill_holes(_component(cleaned, seed))
        if not _covers(component, (x1, y1, x2, y2)) or _is_open(component):
            found.append(None)
            continue
        ys, xs = np.nonzero(component)
        key = (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()))
        if key not in cache:
            rect = inner_rect(component)
            if rect is not None:
                left, top, right, bottom = rect
                margin = int(INNER_MARGIN * min(right - left, bottom - top))
                rect = (left + margin, top + margin, right - margin, bottom - margin)
                if rect[2] - rect[0] < 2 or rect[3] - rect[1] < 2:
                    rect = None
            cache[key] = rect
        found.append(cache[key])
    return found
