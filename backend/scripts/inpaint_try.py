"""
Thử xoá chữ (Phase 8.1) trên ảnh thật: PaddleOCR lấy khung dòng → inpaint → lưu ảnh so sánh.

  .venv\\Scripts\\python scripts/inpaint_try.py --samples --out <thư mục>
  .venv\\Scripts\\python scripts/inpaint_try.py anh.png --lang ja --out <thư mục>

  --hard: mẫu khó Phase 8.3 (test-pages/inpaint-samples), có chấm điểm.

Mỗi ảnh ra 1 file `<tên>_compare.png`: [ảnh gốc | mask | đã xoá chữ]. Chỉ in ASCII (console cp950).

Điểm `--hard` (so với bản "sạch" không chữ của cùng mẫu):
  residual = số pixel lệch bản sạch > 40 SAU khi xoá / số pixel lệch TRƯỚC khi xoá (= số pixel chữ), %.
  0 % = hoàn hảo; 100 % = tệ như chưa xoá. Tính cả chữ sót lẫn chỗ vá hỏng (viền, nền).
"""

import argparse
import json
import sys
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.inpaint.opencv_inpaint import inpaint_text  # noqa: E402
from app.ocr.paddle_engine import PaddleOcrEngine  # noqa: E402

SAMPLES_DIR = Path(__file__).resolve().parents[2] / "test-pages" / "ocr-samples"
HARD_DIR = Path(__file__).resolve().parents[2] / "test-pages" / "inpaint-samples"
BAD_DIFF = 40


def bad_pixels(image: np.ndarray, clean: np.ndarray) -> int:
    return int(np.count_nonzero(np.abs(image.astype(np.int16) - clean.astype(np.int16)).max(axis=2) > BAD_DIFF))


def run(engine: PaddleOcrEngine, path: Path, lang: str, out_dir: Path, clean_path: Path | None = None) -> float | None:
    image = cv2.imread(str(path), cv2.IMREAD_COLOR)
    if image is None:
        print(f"[skip] cannot read {path}")
        return None
    ocr = engine.recognize(image, lang)  # type: ignore[arg-type]
    boxes = [line.box for line in ocr.lines]
    oracle = ""
    if not boxes and clean_path is not None:
        # OCR không thấy dòng nào → dùng khung bao vùng khác bản sạch ("đáp án") để vẫn đo được xoá chữ.
        clean = cv2.imread(str(clean_path), cv2.IMREAD_COLOR)
        ys, xs = np.nonzero(np.abs(image.astype(np.int16) - clean.astype(np.int16)).max(axis=2) > BAD_DIFF)
        if ys.size:
            boxes = [(int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)]
            oracle = " (OCR=0 lines, oracle box)"
    result = inpaint_text(image, boxes)
    mask_bgr = cv2.cvtColor(result.mask, cv2.COLOR_GRAY2BGR)
    compare = np.hstack([image, mask_bgr, result.image])
    target = out_dir / f"{path.stem}_compare.png"
    cv2.imwrite(str(target), compare)
    score = ""
    residual: float | None = None
    if clean_path is not None:
        clean = cv2.imread(str(clean_path), cv2.IMREAD_COLOR)
        residual = 100 * bad_pixels(result.image, clean) / max(1, bad_pixels(image, clean))
        score = f" residual={residual:.1f}%"
    print(
        f"{path.name}: lines={len(boxes)} mask={result.mask_ratio:.3f} bg={result.background} "
        f"inpaint={result.elapsed_ms:.1f}ms{score}{oracle} -> {target.name}"
    )
    return residual


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("image", nargs="?", type=Path)
    parser.add_argument("--lang", default="ja", choices=["ja", "ko", "zh"])
    parser.add_argument("--samples", action="store_true", help="chạy mọi ảnh trong test-pages/ocr-samples")
    parser.add_argument("--hard", action="store_true", help="chạy mẫu khó test-pages/inpaint-samples + chấm điểm")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)

    engine = PaddleOcrEngine()
    if args.samples:
        for sample in json.loads((SAMPLES_DIR / "samples.json").read_text(encoding="utf-8")):
            run(engine, SAMPLES_DIR / sample["file"], sample["lang"], args.out)
    elif args.hard:
        scores = []
        for sample in json.loads((HARD_DIR / "samples.json").read_text(encoding="utf-8")):
            scores.append(run(engine, HARD_DIR / sample["file"], sample["lang"], args.out, HARD_DIR / sample["clean"]))
        valid = [s for s in scores if s is not None]
        print(f"mean residual = {sum(valid) / max(1, len(valid)):.1f}%")
    elif args.image is not None:
        run(engine, args.image, args.lang, args.out)
    else:
        parser.error("cần đường dẫn ảnh hoặc --samples")


if __name__ == "__main__":
    main()
