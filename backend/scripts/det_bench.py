"""
So sánh model PHÁT HIỆN chữ của PaddleOCR (Phase 9.3) — tốc độ + độ đúng trên mọi bộ ảnh mẫu.

  .venv\\Scripts\\python scripts/det_bench.py [--models default PP-OCRv5_mobile_det]

`default` = model phát hiện mặc định theo ngôn ngữ (ja/zh: PP-OCRv6_medium_det, ko: PP-OCRv5_server_det).
Đo:
  ocr-samples   5 bong bóng — số ảnh đọc ĐÚNG HẾT chữ (so samples.json)
  page-samples  3 trang nhiều bong bóng — số trang ra đúng khối + thứ tự đọc (app/ocr/layout.py)
  inpaint-samples  6 mẫu khó — số dòng tìm được (chỉ để so, không có đáp án dòng)
  tốc độ        ja_page ×1, ×2, ×2 lát 2×2 (1120×1040, 2240×2080) — trung bình 2 lần, đã khởi động
Chỉ in ASCII (console cp950).
"""

import argparse
import json
import os
import sys
import time
import unicodedata
from pathlib import Path

import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

import truststore  # noqa: E402

truststore.inject_into_ssl()
os.environ.setdefault("PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK", "True")

from app.ocr.layout import arrange  # noqa: E402
from app.ocr.paddle_engine import DET_MAX_SIDE, PADDLE_LANG  # noqa: E402
from app.ocr.types import OcrLine  # noqa: E402

ROOT = Path(__file__).resolve().parents[2] / "test-pages"


def make_pipeline(lang: str, det_model: str):  # type: ignore[no-untyped-def]
    from paddleocr import PaddleOCR

    extra = {} if det_model == "default" else {"text_detection_model_name": det_model}
    return PaddleOCR(
        lang=PADDLE_LANG[lang],  # type: ignore[index]
        use_doc_orientation_classify=False,
        use_doc_unwarping=False,
        use_textline_orientation=False,
        enable_mkldnn=False,
        text_det_limit_type="max",
        text_det_limit_side_len=DET_MAX_SIDE,
        **extra,
    )


def read(pipeline, image) -> list[OcrLine]:  # type: ignore[no-untyped-def]
    result = list(pipeline.predict(image))[0]
    return [
        OcrLine(text=t, score=float(s), box=tuple(int(v) for v in b))  # type: ignore[arg-type]
        for t, s, b in zip(result["rec_texts"], result["rec_scores"], result["rec_boxes"], strict=True)
        if t.strip()
    ]


def norm(text: str) -> str:
    return unicodedata.normalize("NFKC", text).replace("〜", "~").replace("～", "~")


def bench(det_model: str) -> None:
    pipelines: dict[str, object] = {}

    def pipe(lang: str):  # type: ignore[no-untyped-def]
        if lang not in pipelines:
            pipelines[lang] = make_pipeline(lang, det_model)
        return pipelines[lang]

    ok = 0
    samples = json.loads((ROOT / "ocr-samples" / "samples.json").read_text(encoding="utf-8"))
    for s in samples:
        lines, _ = arrange(read(pipe(s["lang"]), str(ROOT / "ocr-samples" / s["file"])), s["lang"])
        ok += [norm(line.text) for line in lines] == [norm(t) for t in s["expected"]]
    print(f"  ocr-samples   {ok}/{len(samples)} exact")

    ok = 0
    pages = json.loads((ROOT / "page-samples" / "samples.json").read_text(encoding="utf-8"))
    for s in pages:
        lines, blocks = arrange(read(pipe(s["lang"]), str(ROOT / "page-samples" / s["file"])), s["lang"])
        got = [[norm(lines[i].text) for i in b.lines] for b in blocks]
        ok += got == [[norm(t) for t in block] for block in s["blocks"]]
    print(f"  page-samples  {ok}/{len(pages)} blocks+order exact")

    counts = []
    for s in json.loads((ROOT / "inpaint-samples" / "samples.json").read_text(encoding="utf-8")):
        lines, _ = arrange(read(pipe(s["lang"]), str(ROOT / "inpaint-samples" / s["file"])), s["lang"])
        counts.append(f"{Path(s['file']).stem}={len(lines)}")
    print(f"  inpaint-samples lines: {' '.join(counts)}")

    page = cv2.imread(str(ROOT / "page-samples" / "ja_page.png"))
    for label, image in [
        ("560x520", page),
        ("1120x1040", cv2.resize(page, None, fx=2, fy=2)),
        ("2240x2080", np.tile(cv2.resize(page, None, fx=2, fy=2), (2, 2, 1))),
    ]:
        read(pipe("ja"), image)  # khởi động
        started = time.perf_counter()
        for _ in range(2):
            found = read(pipe("ja"), image)
        print(f"  speed {label:>9}: {(time.perf_counter() - started) / 2:.2f} s, {len(found)} lines")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--models", nargs="+", default=["default", "PP-OCRv5_mobile_det"])
    args = parser.parse_args()
    for model in args.models:
        print(f"== det model: {model}")
        bench(model)


if __name__ == "__main__":
    main()
