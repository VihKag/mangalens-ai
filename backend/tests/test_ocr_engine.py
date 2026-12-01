"""
Test OCR thật trên ảnh mẫu (chậm hơn test API: ~5 s, chủ yếu để nạp model).

Tự BỎ QUA nếu máy chưa có model (vd. vừa clone dự án, chưa chạy scripts/ocr_try.py lần nào)
— để `pytest` không âm thầm tải ~230 MB model.
"""

from pathlib import Path

import pytest

MODELS_DIR = Path.home() / ".paddlex" / "official_models"
SAMPLES_DIR = Path(__file__).resolve().parents[2] / "test-pages" / "ocr-samples"

pytestmark = pytest.mark.skipif(
    not (MODELS_DIR / "PP-OCRv6_medium_rec").exists(),
    reason="Chưa tải model PaddleOCR — chạy scripts/ocr_try.py --samples một lần trước",
)


@pytest.fixture(scope="module")
def engine():  # type: ignore[no-untyped-def]
    from app.ocr.paddle_engine import PaddleOcrEngine

    return PaddleOcrEngine()


def test_vertical_japanese_reads_columns_right_to_left(engine) -> None:  # type: ignore[no-untyped-def]
    result = engine.recognize(SAMPLES_DIR / "ja_vertical.png", "ja")
    assert [line.text for line in result.lines] == ["おはよう！", "元気？"]
    assert all(line.score > 0.9 for line in result.lines)


def test_chinese_bubble(engine) -> None:  # type: ignore[no-untyped-def]
    result = engine.recognize(SAMPLES_DIR / "zh_bubble.png", "zh")
    assert result.text == "你好！\n好久不见。"
    # Khung dòng nằm trong ảnh (280×150).
    for line in result.lines:
        x1, y1, x2, y2 = line.box
        assert 0 <= x1 < x2 <= 280 and 0 <= y1 < y2 <= 150
