"""
Thử cả chuỗi qua HTTP như extension: POST /ocr từng ảnh mẫu → POST /translate (mỗi ngôn ngữ 1 request).

  (bật backend trước)  .venv\\Scripts\\python -m app --port 8010
  .venv\\Scripts\\python scripts/pipeline_try.py --url http://127.0.0.1:8010 [--style manga]

GỌI LLM THẬT (Groq/Gemini free tier theo backend/.env) — mỗi lần chạy 3 request dịch.
In UTF-8 ra file `--out` (console cp950 không in được tiếng Việt); console chỉ in ASCII.
"""

import argparse
import json
import time
import urllib.request
from collections import defaultdict
from pathlib import Path

SAMPLES_DIR = Path(__file__).resolve().parents[2] / "test-pages" / "ocr-samples"
HEADERS = {"X-MangaLens-Client": "extension"}


def post(url: str, body: bytes, content_type: str, timeout: float) -> dict:
    request = urllib.request.Request(url, data=body, method="POST", headers={**HEADERS, "Content-Type": content_type})
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.loads(response.read().decode("utf-8"))


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://127.0.0.1:8010")
    parser.add_argument("--style", default="natural", choices=["natural", "casual", "formal", "literal", "manga"])
    parser.add_argument("--out", type=Path, required=True, help="file JSON kết quả (UTF-8)")
    args = parser.parse_args()

    by_lang: dict[str, list[dict]] = defaultdict(list)
    for sample in json.loads((SAMPLES_DIR / "samples.json").read_text(encoding="utf-8")):
        ocr = post(f"{args.url}/ocr?lang={sample['lang']}", (SAMPLES_DIR / sample["file"]).read_bytes(), "image/png", 30)
        by_lang[sample["lang"]].append({"id": sample["file"], "text": ocr["text"], "ocrMs": ocr["elapsedMs"]})
        print(f"ocr {sample['file']}: {len(ocr['lines'])} lines, {ocr['elapsedMs']} ms")

    report = []
    for lang, items in by_lang.items():
        started = time.perf_counter()
        body = {"lang": lang, "style": args.style, "items": [{"id": i["id"], "text": i["text"]} for i in items]}
        result = post(f"{args.url}/translate", json.dumps(body).encode("utf-8"), "application/json", 90)
        wall = (time.perf_counter() - started) * 1000
        translations = {item["id"]: item["translation"] for item in result["items"]}
        for item in items:
            report.append({**item, "lang": lang, "translation": translations.get(item["id"], "")})
        print(f"translate {lang}: {len(items)} items via {result['provider']}/{result['model']} in {wall:.0f} ms")

    args.out.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"wrote {args.out}")


if __name__ == "__main__":
    main()
