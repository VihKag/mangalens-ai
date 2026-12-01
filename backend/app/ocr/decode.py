"""Giải mã bytes ảnh (PNG/JPEG/WebP) → mảng numpy BGR, có kiểm tra kích thước."""

import cv2
import numpy as np

# Ảnh vùng bong bóng thường < 1000 px; ảnh chụp cả màn hình 4K ~ 3840 px.
MAX_IMAGE_SIDE = 4096


class InvalidImageError(ValueError):
    """Bytes không phải ảnh hợp lệ, hoặc ảnh quá lớn."""


def decode_image(data: bytes) -> np.ndarray:
    # IMREAD_COLOR: luôn ra 3 kênh BGR (ảnh xám / có kênh alpha cũng được chuyển về).
    image = cv2.imdecode(np.frombuffer(data, dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise InvalidImageError("Không đọc được ảnh (chỉ nhận PNG, JPEG, WebP).")
    height, width = image.shape[:2]
    if max(height, width) > MAX_IMAGE_SIDE:
        raise InvalidImageError(f"Ảnh quá lớn ({width}×{height}); cạnh dài tối đa {MAX_IMAGE_SIDE} px.")
    return image
