"""Kiểu dữ liệu cho dịch — độc lập với provider (Groq, Gemini…)."""

from dataclasses import dataclass, field
from typing import Literal

from app.ocr.types import Lang

Style = Literal["natural", "casual", "formal", "literal", "manga"]
STYLES: tuple[Style, ...] = ("natural", "casual", "formal", "literal", "manga")

# Ngôn ngữ ĐÍCH (2026-12-03): mặc định tiếng Việt; dịch chéo được giữa mọi ngôn ngữ đã hỗ trợ.
TargetLang = Literal["vi", "en", "ja", "ko", "zh"]
TARGET_LANGS: tuple[TargetLang, ...] = ("vi", "en", "ja", "ko", "zh")


@dataclass(frozen=True)
class SourceItem:
    """Một đoạn cần dịch — thường là chữ của MỘT vùng (bong bóng thoại)."""

    id: str
    text: str


@dataclass(frozen=True)
class GlossaryEntry:
    """Từ điển tên riêng / thuật ngữ: buộc AI dịch nhất quán."""

    source: str
    target: str
    note: str = ""


@dataclass(frozen=True)
class TranslateJob:
    lang: Lang
    style: Style
    items: list[SourceItem]
    glossary: list[GlossaryEntry] = field(default_factory=list)
    # Vài câu thoại trước đó (bản gốc) — giúp AI hiểu ngữ cảnh, xưng hô.
    context: list[str] = field(default_factory=list)
    target: TargetLang = "vi"


@dataclass(frozen=True)
class TranslatedItem:
    id: str
    translation: str


@dataclass(frozen=True)
class TranslateOutcome:
    items: list[TranslatedItem]
    provider: str
    model: str
    elapsed_ms: float
