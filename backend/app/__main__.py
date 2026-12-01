"""
Chạy backend:  .venv\\Scripts\\python -m app            (cổng 8000)
               .venv\\Scripts\\python -m app --port 8010 (cổng khác, nếu 8000 đang bận)

Thứ tự ưu tiên: tham số dòng lệnh > biến môi trường MANGALENS_HOST/PORT > mặc định.
Đổi cổng thì nhớ đổi "URL backend" trong ⚙ Cài đặt của extension cho khớp.

Chỉ in ký tự ASCII ra console: console Windows trên máy này dùng bảng mã cp950,
in tiếng Việt có dấu sẽ làm chương trình crash.
"""

import argparse

import uvicorn

from app.config import load_settings


def main() -> None:
    settings = load_settings()
    parser = argparse.ArgumentParser(description="MangaLens AI backend")
    parser.add_argument("--host", default=settings.host)
    parser.add_argument("--port", type=int, default=settings.port)
    args = parser.parse_args()

    print(f"MangaLens backend -> http://{args.host}:{args.port}  (Ctrl+C to stop)")
    uvicorn.run("app.main:app", host=args.host, port=args.port, log_level="info")


if __name__ == "__main__":
    main()
