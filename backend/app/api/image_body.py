"""
Đọc BODY là file ảnh (bytes) — dùng chung cho POST /ocr (Phase 4.3) và POST /inpaint (Phase 8.1).

Quy ước D26: body = bytes ảnh, header `Content-Type: image/png|jpeg|webp`, KHÔNG multipart.
"""

from typing import Any

import numpy as np
from fastapi import HTTPException, Request

from app.ocr.decode import InvalidImageError, decode_image

MAX_BODY_BYTES = 10 * 1024 * 1024  # 10 MB — ảnh vùng PNG thường chỉ vài chục–vài trăm KB
ACCEPTED_TYPES = {"image/png", "image/jpeg", "image/webp"}

# Khai báo cho trang /docs biết body là file ảnh → Swagger hiện nút chọn file.
IMAGE_BODY_OPENAPI: dict[str, Any] = {
    "requestBody": {
        "required": True,
        "content": {t: {"schema": {"type": "string", "format": "binary"}} for t in sorted(ACCEPTED_TYPES)},
    }
}


async def read_image_body(request: Request) -> np.ndarray:
    """Kiểm tra Content-Type + kích thước rồi giải mã → ảnh BGR. Lỗi → HTTPException 415/413/400."""
    content_type = request.headers.get("content-type", "").split(";")[0].strip().lower()
    if content_type not in ACCEPTED_TYPES:
        raise HTTPException(415, f"Content-Type phải là một trong {sorted(ACCEPTED_TYPES)}, nhận được '{content_type}'.")

    declared = request.headers.get("content-length")
    if declared is not None and declared.isdigit() and int(declared) > MAX_BODY_BYTES:
        raise HTTPException(413, f"Ảnh quá lớn (tối đa {MAX_BODY_BYTES // (1024 * 1024)} MB).")
    data = await request.body()
    if len(data) > MAX_BODY_BYTES:
        raise HTTPException(413, f"Ảnh quá lớn (tối đa {MAX_BODY_BYTES // (1024 * 1024)} MB).")

    try:
        return decode_image(data)
    except InvalidImageError as err:
        raise HTTPException(400, str(err)) from err
