"""
Server tĩnh cho thư mục test-pages/ — giống `python -m http.server` nhưng có thêm
header CORS, để test được ảnh cross-origin TẢI CÓ crossorigin="anonymous".

Chạy (từ thư mục gốc dự án):
    python test-pages/serve.py              # http://127.0.0.1:5500
    python test-pages/serve.py --port 5600

Mọi response đều có:
    Access-Control-Allow-Origin: *   → cho phép trang khác origin đọc pixel ảnh
                                       (CHỈ khi thẻ <img> có crossorigin="anonymous")
    Cache-Control: no-store          → sửa file test là thấy ngay, không dính cache
"""

import argparse
import functools
import http.server
from pathlib import Path

ROOT = Path(__file__).resolve().parent


class CorsRequestHandler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


def main() -> None:
    parser = argparse.ArgumentParser(description="MangaLens test-pages server (CORS enabled)")
    parser.add_argument("--port", type=int, default=5500)
    parser.add_argument("--bind", default="127.0.0.1")
    args = parser.parse_args()

    handler = functools.partial(CorsRequestHandler, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer((args.bind, args.port), handler)
    # Chỉ dùng ký tự ASCII: console Windows có thể dùng bảng mã cũ (vd. cp950/cp1258)
    # → in tiếng Việt có dấu sẽ ném UnicodeEncodeError và làm server dừng ngay.
    print(f"Serving {ROOT} at http://{args.bind}:{args.port} (CORS: *) - Ctrl+C to stop")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
