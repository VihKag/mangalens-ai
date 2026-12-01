"""
Đọc thử OCR bằng dòng lệnh (Phase 4.2) — chưa cần server, chưa cần extension.

Từ thư mục backend:
    .venv\\Scripts\\python scripts\\ocr_try.py ..\\test-pages\\ocr-samples\\ja_horizontal.png --lang ja
    .venv\\Scripts\\python scripts\\ocr_try.py C:\\Users\\...\\Downloads\\mangalens-V1.png --lang ko
    .venv\\Scripts\\python scripts\\ocr_try.py --samples              # chạy hết ảnh mẫu + chấm điểm
    .venv\\Scripts\\python scripts\\ocr_try.py --samples --upscale 2  # phóng to ảnh x2 trước khi OCR

Lần chạy đầu với mỗi ngôn ngữ sẽ TẢI model (cần Internet, vài chục–vài trăm MB).
"""

import argparse
import json
import sys
import unicodedata
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))  # để import được gói `app`

from app.ocr.paddle_engine import PaddleOcrEngine  # noqa: E402
from app.ocr.types import SUPPORTED_LANGS, Lang  # noqa: E402

SAMPLES_DIR = Path(__file__).resolve().parents[2] / "test-pages" / "ocr-samples"


def load_image(path: Path, upscale: float) -> np.ndarray:
    # cv2.imread không đọc được đường dẫn có ký tự Unicode trên Windows → đọc bytes rồi giải mã.
    image = cv2.imdecode(np.fromfile(str(path), dtype=np.uint8), cv2.IMREAD_COLOR)
    if image is None:
        raise SystemExit(f"Khong doc duoc anh: {path}")
    if upscale != 1:
        image = cv2.resize(image, None, fx=upscale, fy=upscale, interpolation=cv2.INTER_CUBIC)
    return image


def levenshtein(a: str, b: str) -> int:
    """Số phép sửa (thêm/xoá/thay 1 ký tự) tối thiểu để biến a thành b."""
    previous = list(range(len(b) + 1))
    for i, char_a in enumerate(a, 1):
        current = [i]
        for j, char_b in enumerate(b, 1):
            current.append(min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + (char_a != char_b)))
        previous = current
    return previous[-1]


def normalize(text: str) -> str:
    """
    Chuẩn hoá trước khi so: NFKC gộp ký tự toàn khổ/nửa khổ (！→!, ～→~), và coi dấu sóng
    〜 (U+301C) với dấu ngã ～ (U+FF5E) là một — hai ký tự trông y hệt nhau, OCR hay trả nhầm.
    """
    return unicodedata.normalize("NFKC", text).replace("〜", "~")


def char_accuracy(got: str, expected: str) -> float:
    """1 − (số ký tự sai / độ dài đáp án). Bỏ khoảng trắng và xuống dòng khi so."""
    got_clean = "".join(normalize(got).split())
    expected_clean = "".join(normalize(expected).split())
    if not expected_clean:
        return 1.0
    return max(0.0, 1 - levenshtein(got_clean, expected_clean) / len(expected_clean))


def run_one(engine: PaddleOcrEngine, path: Path, lang: Lang, upscale: float) -> str:
    result = engine.recognize(load_image(path, upscale), lang)
    print(f"\n== {path.name} [{lang}] {result.elapsed_ms:.0f} ms, {len(result.lines)} dong")
    for line in result.lines:
        print(f"  {line.score:.2f}  {line.box}  {line.text}")
    return result.text


def run_samples(engine: PaddleOcrEngine, upscale: float) -> None:
    manifest = json.loads((SAMPLES_DIR / "samples.json").read_text(encoding="utf-8"))
    rows = []
    for sample in manifest:
        got = run_one(engine, SAMPLES_DIR / sample["file"], sample["lang"], upscale)
        expected = "\n".join(sample["expected"])
        rows.append((sample["file"], char_accuracy(got, expected)))
    print(f"\n== Do chinh xac theo ky tu (upscale x{upscale}) ==")
    for name, accuracy in rows:
        print(f"  {accuracy * 100:5.1f}%  {name}")


def main() -> None:
    # Khi output bị chuyển hướng/pipe, Windows dùng bảng mã cũ (cp950…) → ép UTF-8 để in được chữ CJK.
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

    parser = argparse.ArgumentParser(description="Thu OCR MangaLens")
    parser.add_argument("image", nargs="?", type=Path, help="duong dan anh PNG/JPG")
    parser.add_argument("--lang", choices=SUPPORTED_LANGS, default="ja")
    parser.add_argument("--samples", action="store_true", help="chay het anh mau trong test-pages/ocr-samples")
    parser.add_argument("--upscale", type=float, default=1.0, help="phong to anh truoc khi OCR")
    args = parser.parse_args()

    engine = PaddleOcrEngine()
    if args.samples:
        run_samples(engine, args.upscale)
    elif args.image is not None:
        run_one(engine, args.image, args.lang, args.upscale)
    else:
        parser.error("can duong dan anh hoac --samples")


if __name__ == "__main__":
    main()
