"""Test gom khối + thứ tự đọc (Phase 9.1): khung giả (nhanh) + PaddleOCR thật trên trang mẫu."""

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.ocr.layout import arrange, blocks_text, is_junk
from app.ocr.types import OcrLine
from app.security import CLIENT_HEADER, CLIENT_HEADER_VALUE
from app.translate.service import Translator

PAGES_DIR = Path(__file__).resolve().parents[2] / "test-pages" / "page-samples"


def line(text: str, box: tuple[int, int, int, int], score: float = 0.99) -> OcrLine:
    return OcrLine(text=text, score=score, box=box)


def texts(lines: list[OcrLine], blocks) -> list[list[str]]:  # type: ignore[no-untyped-def]
    return [[lines[i].text for i in block.lines] for block in blocks]


def test_vertical_columns_read_right_to_left_and_bubbles_right_to_left() -> None:
    # Hai bong bóng chữ dọc cạnh nhau, mỗi cái 2 cột; PaddleOCR trả lộn xộn.
    raw = [
        line("C2", (100, 10, 130, 110)),  # bong bóng trái, cột trái
        line("A2", (300, 10, 330, 110)),  # bong bóng phải, cột trái
        line("C1", (135, 10, 165, 110)),  # bong bóng trái, cột phải
        line("A1", (335, 10, 365, 110)),  # bong bóng phải, cột phải
    ]
    lines, blocks = arrange(raw, "ja")
    assert texts(lines, blocks) == [["A1", "A2"], ["C1", "C2"]]
    assert all(block.vertical for block in blocks)
    assert blocks[0].box == (300, 10, 365, 110)
    assert blocks_text(lines, blocks) == "A1\nA2\n\nC1\nC2"


def test_korean_rows_left_to_right_then_down() -> None:
    raw = [
        line("bottom", (40, 300, 200, 330)),
        line("right", (300, 50, 460, 80)),
        line("left-2", (40, 84, 200, 114)),
        line("left-1", (40, 50, 200, 80)),
    ]
    lines, blocks = arrange(raw, "ko")
    assert texts(lines, blocks) == [["left-1", "left-2"], ["right"], ["bottom"]]
    assert not any(block.vertical for block in blocks)


def test_same_row_is_right_to_left_for_japanese() -> None:
    raw = [line("left", (0, 0, 100, 30)), line("right", (300, 10, 400, 40))]
    lines, blocks = arrange(raw, "ja")
    assert texts(lines, blocks) == [["right"], ["left"]]


def test_junk_lines_are_dropped_but_confident_punctuation_kept() -> None:
    assert is_junk(line("\\\\\\\\", (0, 0, 300, 30), score=0.55))
    assert not is_junk(line("……", (0, 0, 60, 20), score=0.95))
    assert not is_junk(line("ドド", (0, 0, 60, 30), score=0.5))  # có chữ → giữ
    lines, blocks = arrange([line("\\\\\\", (0, 400, 500, 430), 0.5), line("はい", (10, 10, 70, 40))], "ja")
    assert [l.text for l in lines] == ["はい"]
    assert len(blocks) == 1


def test_empty_input() -> None:
    assert arrange([], "zh") == ([], [])


@pytest.mark.skipif(
    not (Path.home() / ".paddlex" / "official_models" / "PP-OCRv6_medium_rec").exists(),
    reason="Chưa tải model PaddleOCR",
)
@pytest.mark.parametrize("sample", json.loads((PAGES_DIR / "samples.json").read_text(encoding="utf-8")), ids=lambda s: s["file"])
def test_real_paddle_reading_order(sample: dict, real_client: TestClient) -> None:
    response = real_client.post(
        f"/ocr?lang={sample['lang']}",
        content=(PAGES_DIR / sample["file"]).read_bytes(),
        headers={CLIENT_HEADER: CLIENT_HEADER_VALUE, "Content-Type": "image/png"},
    )
    assert response.status_code == 200
    body = response.json()
    got = [[body["lines"][i]["text"] for i in block["lines"]] for block in body["blocks"]]
    assert got == sample["blocks"]
    assert body["text"] == "\n\n".join("\n".join(block) for block in sample["blocks"])


@pytest.fixture(scope="module")
def real_client() -> TestClient:
    return TestClient(create_app(translator=Translator([])), base_url="http://127.0.0.1:8000")
