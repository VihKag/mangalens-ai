"""
"Hợp đồng" chung cho mọi OCR engine (Phase 4.3).

API /ocr chỉ biết tới OcrEngine, không biết PaddleOCR. Muốn thêm manga-ocr (Phase 9)
hay một engine khác → viết class mới có `name` + `recognize()` là xong, không sửa API.
Test cũng dùng điều này: thay engine thật (chậm, cần model) bằng engine giả (tức thì).

typing.Protocol = "duck typing có kiểm tra": class không cần kế thừa OcrEngine,
chỉ cần CÓ đúng các thuộc tính/hàm này là mypy/pyright chấp nhận.
"""

from typing import Protocol

import numpy as np

from app.ocr.types import Lang, OcrResult


class OcrEngine(Protocol):
    name: str

    def recognize(self, image: np.ndarray, lang: Lang) -> OcrResult:
        """`image`: ảnh BGR (định dạng OpenCV), kiểu uint8, shape (cao, rộng, 3)."""
        ...
