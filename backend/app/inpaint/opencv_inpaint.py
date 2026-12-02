"""
Xoá chữ gốc theo khung các dòng OCR (Phase 8.1).

Hai bước:
 1. build_text_mask — trong MỖI khung dòng (nới vài px), ước lượng màu nền = trung vị
    các pixel trên viền khung. Pixel lệch xa màu nền = nét chữ → mask. Nới mask thêm
    vài px để ăn cả viền răng cưa (anti-aliasing) của chữ.
    Viền khung KHÔNG đồng màu (screentone, chữ đè lên tranh) → không tách được nét chữ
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
# Độ "lốm đốm" của viền (phân vị 75 của |pixel - nền|) vượt ngưỡng này = nền không đồng màu.
NOISY_BORDER = 24
INPAINT_RADIUS = 3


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


def _border(patch: np.ndarray) -> np.ndarray:
    """Các pixel trên 4 cạnh của patch (2D hoặc 3D), gộp thành 1 mảng."""
    return np.concatenate([patch[0], patch[-1], patch[1:-1, 0], patch[1:-1, -1]])


def build_text_mask(image: np.ndarray, boxes: list[Box]) -> tuple[np.ndarray, tuple[int, int, int]]:
    """Mask nét chữ trong các khung dòng + màu nền (R, G, B) ước lượng từ viền các khung."""
    height, width = image.shape[:2]
    gray = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    mask = np.zeros((height, width), dtype=np.uint8)
    border_colors: list[np.ndarray] = []

    for box in boxes:
        short_side = min(abs(box[2] - box[0]), abs(box[3] - box[1]))
        # Khung OCR khá sát chữ → nới ~8 % cạnh ngắn (ít nhất 3 px) để không sót nét.
        clamped = _clamp_box(box, max(3, round(short_side * 0.08)), width, height)
        if clamped is None:
            continue
        left, top, right, bottom = clamped
        patch = gray[top:bottom, left:right].astype(np.int16)
        border = _border(patch)
        background = int(np.median(border))
        noise = float(np.percentile(np.abs(border - background), 75))
        if noise > NOISY_BORDER:
            mask[top:bottom, left:right] = 255
        else:
            strokes = np.abs(patch - background) > DIFF_THRESHOLD
            mask[top:bottom, left:right][strokes] = 255
            border_colors.append(_border(image[top:bottom, left:right]))

    if mask.any():
        # Nới mask 2 px (ăn viền răng cưa + bóng mờ quanh nét chữ).
        kernel = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (3, 3))
        mask = cv2.dilate(mask, kernel, iterations=2)

    if border_colors:
        b, g, r = np.median(np.concatenate(border_colors), axis=0)
    else:
        # Không khung nào có nền đồng màu → lấy trung vị cả ảnh.
        b, g, r = np.median(image.reshape(-1, 3), axis=0)
    return mask, (int(r), int(g), int(b))


def inpaint_text(image: np.ndarray, boxes: list[Box]) -> InpaintResult:
    started = time.perf_counter()
    mask, background = build_text_mask(image, boxes)
    cleaned = cv2.inpaint(image, mask, INPAINT_RADIUS, cv2.INPAINT_TELEA) if mask.any() else image.copy()
    return InpaintResult(
        image=cleaned,
        mask=mask,
        background=background,
        mask_ratio=float(np.count_nonzero(mask)) / mask.size if mask.size else 0.0,
        elapsed_ms=(time.perf_counter() - started) * 1000,
    )
