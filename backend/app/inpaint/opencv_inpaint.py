"""
Xoá chữ gốc theo khung các dòng OCR (Phase 8.1).

Hai bước:
 1. build_text_mask — trong MỖI khung dòng (nới vài px), ước lượng màu nền = trung vị
    các pixel trên viền khung. Pixel lệch xa màu nền (≥ một nửa mức của mực chữ) = nét chữ
    → mask; viền bong bóng lọt vào lề khung được giữ lại (xem _ink_strokes). Nới mask thêm
    vài px để ăn cả viền răng cưa (anti-aliasing) của chữ.
    Chu vi khung lốm đốm (screentone, hoa văn đậm) → không tách được nét chữ
    → mask cả khung (vẫn xoá được chữ, chỉ là vết vá mờ hơn).
 2. inpaint — cv2.inpaint (thuật toán Telea) tô lại chỗ mask từ các pixel xung quanh.
    Với bong bóng nền trắng/đơn sắc (phần lớn trường hợp) kết quả gần như hoàn hảo.

Vì sao OpenCV mà không phải LaMa / AI inpainting?
  - Zero budget + chạy CPU: OpenCV đã có sẵn (PaddleOCR kéo theo), mỗi vùng vài ms.
  - LaMa cần thêm PyTorch (~1 GB) + model ~200 MB; chỉ đáng khi chữ đè lên tranh phức tạp.
    Để ngỏ: engine khác chỉ cần cùng hàm `inpaint_text(image, boxes)`.
"""

import time
from dataclasses import dataclass

import cv2
import numpy as np

Box = tuple[int, int, int, int]

ENGINE_NAME = "opencv-telea"

# Pixel xám lệch màu nền > ngưỡng này = nét chữ (thang 0–255).
DIFF_THRESHOLD = 48
# Dọc chu vi khung, tỉ lệ số lần đổi "mực ↔ nền" trên mỗi pixel vượt ngưỡng này = nền lốm đốm
# (screentone, chấm, hoa văn đậm) → không tách được nét chữ. Một đường viền bong bóng cắt qua
# mép khung chỉ đổi vài lần nên KHÔNG bị tính là lốm đốm.
NOISY_BORDER = 0.08
INPAINT_RADIUS = 3
# Nới mask quanh nét chữ: 5 % cạnh ngắn khung dòng (dòng chữ cao 40 px → 2 px; 125 px → 6 px).
DILATE_RATIO = 0.05
MIN_DILATE_PX = 2
# Mực chữ = lệch nền ≥ 50 % mức lệch đậm nhất trong khung.
INK_RATIO = 0.5
# Mảng chạm mép khung có < 50 % pixel nằm trong khung OCR gốc → không phải chữ.
OUTSIDE_SHARE = 0.5
# Tô theo chu kỳ (screentone): tìm chu kỳ trong ±16 px; chấp nhận khi sai lệch trung bình
# khi dời 1 chu kỳ < 25 % độ lệch chuẩn của hoa văn.
MAX_PERIOD = 16
PERIOD_MAX_ERROR = 0.25


@dataclass(frozen=True)
class InpaintResult:
    image: np.ndarray  # BGR, cùng kích thước ảnh vào
    mask: np.ndarray  # uint8 0/255
    background: tuple[int, int, int]  # màu nền ước lượng (R, G, B) — extension chọn màu chữ
    mask_ratio: float  # tỉ lệ pixel bị tô lại (0–1)
    elapsed_ms: float


def _clamp_box(box: Box, pad: int, width: int, height: int) -> Box | None:
    x1, y1, x2, y2 = box
    left, right = sorted((x1, x2))
    top, bottom = sorted((y1, y2))
    left, top = max(0, left - pad), max(0, top - pad)
    right, bottom = min(width, right + pad), min(height, bottom + pad)
    if right - left < 2 or bottom - top < 2:
        return None
    return left, top, right, bottom


def _perimeter(patch: np.ndarray) -> np.ndarray:
    """Pixel trên chu vi patch 2D theo VÒNG liên tục: trên (trái→phải), phải, dưới (phải→trái), trái."""
    return np.concatenate([patch[0], patch[1:, -1], patch[-1, -2::-1], patch[-2:0:-1, 0]])


def _ink_threshold(diff: np.ndarray) -> float:
    """Mực chữ = lệch nền ≥ INK_RATIO mức lệch đậm nhất (phân vị 99) trong khung."""
    return max(DIFF_THRESHOLD, INK_RATIO * float(np.percentile(diff, 99)))


def _is_noisy(diff: np.ndarray, threshold: float) -> bool:
    ring = _perimeter(diff) > threshold
    changes = np.count_nonzero(ring != np.roll(ring, 1))
    return changes / ring.size > NOISY_BORDER


def _border(patch: np.ndarray) -> np.ndarray:
    """Các pixel trên 4 cạnh của patch (2D hoặc 3D), gộp thành 1 mảng."""
    return np.concatenate([patch[0], patch[-1], patch[1:-1, 0], patch[1:-1, -1]])


def _ink_strokes(diff: np.ndarray, inner: Box) -> tuple[np.ndarray, np.ndarray]:
    """
    Nét chữ trong một khung (đã nới), từ độ lệch so với màu nền `diff`. Trả về (strokes, protect).
     - Ngưỡng TƯƠNG ĐỐI: mực chữ là phần lệch nền mạnh nhất → chỉ lấy pixel lệch ≥ INK_RATIO
       mức lệch đậm nhất (phân vị 99). Nét tranh nhạt hơn chữ (gạch chéo, tone xám) không bị xoá.
       Phần viền răng cưa mờ của chữ được nới mask (dilate) bù lại sau.
     - Mảng nối liền CHẠM MÉP khung nới = có thứ lọt vào lề (thường là viền bong bóng):
       phần lớn nằm ngoài khung OCR gốc (`inner`) → không phải chữ, giữ nguyên cả mảng;
       còn lại (chữ dính vào viền) → chỉ xoá phần trong khung OCR gốc.
       Pixel được giữ nằm trong `protect` để bước nới mask không ăn lại vào đó.
    """
    strokes = diff > _ink_threshold(diff)
    protect = np.zeros_like(strokes)
    if not strokes.any():
        return strokes, protect

    count, labels, stats, _ = cv2.connectedComponentsWithStats(strokes.astype(np.uint8), connectivity=8)
    height, width = strokes.shape
    x1, y1, x2, y2 = inner
    inside = np.zeros_like(strokes)
    inside[max(0, y1) : max(0, y2), max(0, x1) : max(0, x2)] = True
    inside_counts = np.bincount(labels[inside & strokes], minlength=count)
    for label in range(1, count):
        left, top, w, h, area = stats[label]
        if not (left == 0 or top == 0 or left + w >= width or top + h >= height):
            continue  # nằm gọn trong khung nới → chữ
        component = labels == label
        keep = component if inside_counts[label] < OUTSIDE_SHARE * area else component & ~inside
        strokes &= ~keep
        protect |= keep
    return strokes, protect


def find_period(gray: np.ndarray, known: np.ndarray, max_shift: int = MAX_PERIOD) -> tuple[int, int] | None:
    """
    Chu kỳ lặp của hoa văn (screentone) quanh chỗ cần vá: độ dời (dx, dy) ≠ 0 nhỏ nhất mà ảnh
    dời đi gần như trùng chính nó trên các pixel đã biết (`known`). Không đủ lặp → None.
    Chỉ xét nửa mặt phẳng (dy > 0, hoặc dy = 0 và dx > 0) vì (dx, dy) và (−dx, −dy) như nhau.
    """
    height, width = gray.shape
    values = gray.astype(np.int16)
    spread = float(np.std(values[known])) if known.any() else 0.0
    if spread < 8:
        return None  # nền phẳng — Telea đã đủ tốt
    best: tuple[float, int, int] | None = None
    for dy in range(0, max_shift + 1):
        for dx in range(-max_shift, max_shift + 1):
            if (dy == 0 and dx <= 0) or dx * dx + dy * dy < 4:
                continue
            a = values[dy:, max(0, dx) : width + min(0, dx)]
            b = values[: height - dy, max(0, -dx) : width - max(0, dx)]
            both = known[dy:, max(0, dx) : width + min(0, dx)] & known[: height - dy, max(0, -dx) : width - max(0, dx)]
            if np.count_nonzero(both) < 200:
                continue
            error = float(np.mean(np.abs(a[both] - b[both])))
            if best is None or error < best[0] - 0.5:
                best = (error, dx, dy)
    if best is None or best[0] > PERIOD_MAX_ERROR * spread:
        return None
    return best[1], best[2]


def _periodic_fill(image: np.ndarray, hole: np.ndarray, period: tuple[int, int]) -> np.ndarray:
    """Tô `hole` bằng pixel cách k chu kỳ (k = ±1, ±2, …) — pixel nguồn phải nằm ngoài `hole`."""
    height, width = hole.shape
    out = image.copy()
    todo = hole.copy()
    dx, dy = period
    ys, xs = np.nonzero(todo)
    for k in [k for n in range(1, 40) for k in (n, -n)]:
        if ys.size == 0:
            break
        sy, sx = ys + k * dy, xs + k * dx
        ok = (sy >= 0) & (sy < height) & (sx >= 0) & (sx < width)
        ok[ok] &= ~hole[sy[ok], sx[ok]]
        out[ys[ok], xs[ok]] = image[sy[ok], sx[ok]]
        ys, xs = ys[~ok], xs[~ok]
    return out


def build_text_mask(image: np.ndarray, boxes: list[Box]) -> tuple[np.ndarray, tuple[int, int, int]]:
    """Mask nét chữ trong các khung dòng + màu nền (R, G, B) ước lượng từ viền các khung."""
    mask, background, _ = _build_mask(image, boxes)
    return mask, background


def _build_mask(image: np.ndarray, boxes: list[Box]) -> tuple[np.ndarray, tuple[int, int, int], list[Box]]:
    """Như build_text_mask, thêm danh sách khung (đã nới) có nền lốm đốm — bị mask cả khung."""
    height, width = image.shape[:2]
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    mask = np.zeros((height, width), dtype=np.uint8)
    protect = np.zeros((height, width), dtype=bool)
    noisy_boxes: list[Box] = []
    border_colors: list[np.ndarray] = []

    for box in boxes:
        short_side = min(abs(box[2] - box[0]), abs(box[3] - box[1]))
        # Khung OCR khá sát chữ → nới ~8 % cạnh ngắn (ít nhất 3 px) để không sót nét.
        clamped = _clamp_box(box, max(3, round(short_side * 0.08)), width, height)
        if clamped is None:
            continue
        left, top, right, bottom = clamped
        box_left, box_right = sorted((box[0], box[2]))
        box_top, box_bottom = sorted((box[1], box[3]))
        patch = gray[top:bottom, left:right].astype(np.int16)
        background = int(np.median(_border(patch)))
        diff = np.abs(patch - background)
        if _is_noisy(diff, _ink_threshold(diff)):
            mask[top:bottom, left:right] = 255
            noisy_boxes.append(clamped)
        else:
            inner = (box_left - left, box_top - top, box_right - left, box_bottom - top)
            strokes, kept = _ink_strokes(diff, inner)
            # Nới nét chữ để ăn viền răng cưa + bóng mờ quanh nét. Viền mờ dày theo cỡ chữ
            # (trang PDF vẽ ở 1800 px có viền mờ dày gấp ~3 lần ảnh chụp màn hình) → bán kính
            # tỉ lệ với cạnh ngắn khung dòng, ít nhất 2 px như trước (2026-12-07).
            radius = max(MIN_DILATE_PX, round(short_side * DILATE_RATIO))
            kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * radius + 1, 2 * radius + 1))
            grown = cv2.dilate(strokes.astype(np.uint8) * 255, kernel)
            mask[top:bottom, left:right] |= grown
            protect[top:bottom, left:right] |= kept
            border_colors.append(_border(image[top:bottom, left:right]))

    if mask.any():
        mask[protect] = 0  # viền bong bóng / nét không phải chữ: không tô lại

    if border_colors:
        b, g, r = np.median(np.concatenate(border_colors), axis=0)
    else:
        # Không khung nào có nền đồng màu → lấy trung vị cả ảnh.
        b, g, r = np.median(image.reshape(-1, 3), axis=0)
    return mask, (int(r), int(g), int(b)), noisy_boxes


def inpaint_text(image: np.ndarray, boxes: list[Box]) -> InpaintResult:
    started = time.perf_counter()
    mask, background, noisy_boxes = _build_mask(image, boxes)
    cleaned = cv2.inpaint(image, mask, INPAINT_RADIUS, cv2.INPAINT_TELEA) if mask.any() else image.copy()

    # Khung nền lốm đốm: Telea làm nhoè thành vệt → nếu hoa văn quanh khung lặp đều (screentone),
    # chép lại hoa văn từ chỗ cách đúng 1, 2… chu kỳ.
    height, width = image.shape[:2]
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    for left, top, right, bottom in noisy_boxes:
        margin = 2 * MAX_PERIOD
        x1, y1 = max(0, left - margin), max(0, top - margin)
        x2, y2 = min(width, right + margin), min(height, bottom + margin)
        hole = mask[y1:y2, x1:x2] > 0
        period = find_period(gray[y1:y2, x1:x2], ~hole)
        if period is not None:
            filled = _periodic_fill(image[y1:y2, x1:x2], hole, period)
            cleaned[y1:y2, x1:x2][hole] = filled[hole]
    return InpaintResult(
        image=cleaned,
        mask=mask,
        background=background,
        mask_ratio=float(np.count_nonzero(mask)) / mask.size if mask.size else 0.0,
        elapsed_ms=(time.perf_counter() - started) * 1000,
    )
