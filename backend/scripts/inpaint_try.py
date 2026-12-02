"""
Thử xoá chữ (Phase 8.1) trên ảnh thật: PaddleOCR lấy khung dòng → inpaint → lưu ảnh so sánh.

  .venv\\Scripts\\python scripts/inpaint_try.py --samples --out <thư mục>
  .venv\\Scripts\\python scripts/inpaint_try.py anh.png --lang ja --out <thư mục>

Mỗi ảnh ra 1 file `<tên>_compare.png`: [ảnh gốc | mask | đã xoá chữ]. Chỉ in ASCII (console cp950).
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


def run(engine: PaddleOcrEngine, path: Path, lang: str, out_dir: Path) -> None:
    image = cv2.imread(str(path), cv2.IMREAD_COLOR)
    if image is None:
        print(f"[skip] cannot read {path}")
        return
    ocr = engine.recognize(image, lang)  # type: ignore[arg-type]
    boxes = [line.box for line in ocr.lines]
    result = inpaint_text(image, boxes)
    mask_bgr = cv2.cvtColor(result.mask, cv2.COLOR_GRAY2BGR)
    compare = np.hstack([image, mask_bgr, result.image])
    target = out_dir / f"{path.stem}_compare.png"
    cv2.imwrite(str(target), compare)
    print(
        f"{path.name}: lines={len(boxes)} mask={result.mask_ratio:.3f} bg={result.background} "
        f"inpaint={result.elapsed_ms:.1f}ms -> {target}"
    )


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("image", nargs="?", type=Path)
    parser.add_argument("--lang", default="ja", choices=["ja", "ko", "zh"])
    parser.add_argument("--samples", action="store_true", help="chạy mọi ảnh trong test-pages/ocr-samples")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)

    engine = PaddleOcrEngine()
    if args.samples:
        for sample in json.loads((SAMPLES_DIR / "samples.json").read_text(encoding="utf-8")):
            run(engine, SAMPLES_DIR / sample["file"], sample["lang"], args.out)
    elif args.image is not None:
        run(engine, args.image, args.lang, args.out)
    else:
        parser.error("cần đường dẫn ảnh hoặc --samples")


if __name__ == "__main__":
    main()
