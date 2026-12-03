"""Kiểu dữ liệu kết quả OCR — độc lập với engine (PaddleOCR hôm nay, manga-ocr sau này)."""

from dataclasses import dataclass, field
from typing import Literal

# Mã ngôn ngữ dùng trong toàn dự án (extension + backend).
Lang = Literal["ja", "ko", "zh", "en"]
SUPPORTED_LANGS: tuple[Lang, ...] = ("ja", "ko", "zh", "en")


@dataclass(frozen=True)
class OcrLine:
    """Một dòng (hoặc một cột, với chữ dọc) chữ đọc được."""

    text: str
    # Độ tin cậy 0–1 do model tự đánh giá.
    score: float
    # Khung bao quanh dòng chữ, pixel của ẢNH ĐẦU VÀO: [x_min, y_min, x_max, y_max].
    box: tuple[int, int, int, int]


@dataclass(frozen=True)
class OcrResult:
    lang: Lang
    lines: list[OcrLine] = field(default_factory=list)
    # Thời gian chạy OCR (không tính lần tải model đầu tiên).
    elapsed_ms: float = 0.0

    @property
    def text(self) -> str:
        """Toàn bộ chữ, mỗi dòng một hàng."""
        return "\n".join(line.text for line in self.lines)
