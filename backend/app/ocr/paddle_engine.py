"""
Bọc PaddleOCR 3.x (Phase 4.2).

- Mỗi ngôn ngữ một "pipeline" (model phát hiện chữ + model nhận dạng chữ), tạo LẦN ĐẦU
  khi cần rồi giữ lại trong bộ nhớ: tạo pipeline mất vài giây (nạp model), đọc ảnh
  sau đó chỉ mất vài chục–vài trăm ms.
- Lần đầu dùng một ngôn ngữ, PaddleOCR TẢI model từ HuggingFace về
  %USERPROFILE%\\.paddlex\\official_models (cần Internet; các lần sau dùng bản đã tải).

Model PaddleOCR 3.7 chọn theo `lang` (đọc từ mã nguồn paddleocr/_pipelines/ocr.py):
    japan, ch → PP-OCRv6_medium_det + PP-OCRv6_medium_rec  (một model cho cả Trung + Nhật)
    korean    → PP-OCRv5_server_det + korean_PP-OCRv5_mobile_rec
    en        → model tiếng Anh của PaddleOCR (truyện tiếng Anh — thêm 2026-12-03)
"""

import os
import threading
import time
from pathlib import Path
from typing import Any

import numpy as np

from app.ocr.types import Lang, OcrLine, OcrResult

# Máy có Avast "giả" chứng chỉ HTTPS → thư viện requests (dùng kho chứng chỉ certifi riêng)
# báo lỗi SSL khi tải model. truststore cho Python dùng kho chứng chỉ của Windows
# (nơi Avast đã cài chứng chỉ gốc của nó). Phải gọi TRƯỚC khi import paddleocr.
import truststore

truststore.inject_into_ssl()

# Bỏ bước PaddleX dò tốc độ các nơi chứa model mỗi lần import (chậm, không cần).
os.environ.setdefault("PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK", "True")

PADDLE_LANG: dict[Lang, str] = {"ja": "japan", "ko": "korean", "zh": "ch", "en": "en"}

# Phase 9.3 (dịch cả ảnh): bước PHÁT HIỆN chữ chiếm gần hết thời gian và tăng theo diện tích ảnh
# (đo trên máy này, oneDNN tắt: ảnh 2240×2080 mất 43 s với mặc định, 17.6 s khi thu cạnh dài về 960).
# Chỉ THU NHỎ ảnh lớn hơn 960 px cho bước phát hiện; bước nhận dạng vẫn cắt dòng từ ảnh gốc.
# Vùng bong bóng thường < 960 px → không đổi gì.
DET_MAX_SIDE = 960


class PaddleOcrEngine:
    """Cài đặt OcrEngine (app/ocr/base.py) bằng PaddleOCR."""

    name = "paddleocr"

    def __init__(self) -> None:
        self._pipelines: dict[Lang, Any] = {}
        # FastAPI chạy endpoint `def` thường trong NHIỀU thread cùng lúc.
        # _lock: tạo pipeline đúng 1 lần.  _predict_lock: chỉ 1 ảnh được đọc mỗi lúc —
        # pipeline Paddle không đảm bảo an toàn đa luồng, và OCR đã dùng hết CPU rồi
        # nên chạy song song cũng không nhanh hơn.
        self._lock = threading.Lock()
        self._predict_lock = threading.Lock()

    def _pipeline(self, lang: Lang) -> Any:
        with self._lock:
            if lang not in self._pipelines:
                from paddleocr import PaddleOCR  # import chậm (~vài giây) → chỉ khi thật sự cần

                self._pipelines[lang] = PaddleOCR(
                    lang=PADDLE_LANG[lang],
                    # Ảnh vùng bong bóng đã thẳng → tắt các bước sửa ảnh tài liệu cho nhanh.
                    use_doc_orientation_classify=False,
                    use_doc_unwarping=False,
                    use_textline_orientation=False,
                    # Tắt oneDNN (MKLDNN — thư viện tăng tốc CPU của Intel): với Paddle 3.3.1
                    # trên máy này, model PP-OCRv6 chạy qua oneDNN báo lỗi
                    # "ConvertPirAttribute2RuntimeAttribute not support …". Chạy CPU thường vẫn ổn.
                    enable_mkldnn=False,
                    text_det_limit_type="max",
                    text_det_limit_side_len=DET_MAX_SIDE,
                )
            return self._pipelines[lang]

    def warm_up(self, lang: Lang) -> None:
        """Tạo sẵn pipeline (tải model nếu chưa có)."""
        self._pipeline(lang)

    def recognize(self, image: np.ndarray | str | Path, lang: Lang) -> OcrResult:
        """Đọc chữ. `image`: đường dẫn file, hoặc mảng numpy BGR (định dạng của OpenCV)."""
        pipeline = self._pipeline(lang)
        source = str(image) if isinstance(image, Path) else image

        with self._predict_lock:
            started = time.perf_counter()
            results = pipeline.predict(source)
            elapsed_ms = (time.perf_counter() - started) * 1000

        lines: list[OcrLine] = []
        for result in results:  # 1 ảnh vào → 1 phần tử
            texts = result["rec_texts"]
            scores = result["rec_scores"]
            boxes = result["rec_boxes"]  # numpy N×4: x_min, y_min, x_max, y_max
            for text, score, box in zip(texts, scores, boxes, strict=True):
                if text.strip() == "":
                    continue
                x1, y1, x2, y2 = (int(v) for v in box)
                lines.append(OcrLine(text=text, score=float(score), box=(x1, y1, x2, y2)))
        return OcrResult(lang=lang, lines=lines, elapsed_ms=elapsed_ms)
