# MangaLens AI — Backend

FastAPI chạy trên máy local (`127.0.0.1`), phục vụ extension: OCR (Phase 4), dịch (Phase 5).

## Cài đặt (một lần)

Cần **Python 3.12** (PaddlePaddle chưa hỗ trợ 3.14). Kiểm tra: `py -0p` phải có dòng `-V:3.12`.

```powershell
cd D:\StudioCode\mangalens-ai\backend
py -3.12 -m venv .venv
.venv\Scripts\python -m pip install -r requirements-dev.txt
```

## Chạy

```powershell
.venv\Scripts\python -m app              # http://127.0.0.1:8000
.venv\Scripts\python -m app --port 8010  # nếu cổng 8000 đang bị chương trình khác chiếm
```

Đổi cổng → vào ⚙ Cài đặt của extension, sửa **URL backend** (vd. `http://127.0.0.1:8010`).

- Kiểm tra: mở http://127.0.0.1:8000/health → `{"status":"ok","service":"mangalens-backend",…}`
- Tài liệu API tự sinh: http://127.0.0.1:8000/docs

## Thử OCR (Phase 4.2)

```powershell
.venv\Scripts\python scripts\ocr_try.py --samples                          # 5 ảnh mẫu + chấm điểm
.venv\Scripts\python scripts\ocr_try.py D:\path\mangalens-V1.png --lang ja  # ảnh tải từ panel
```

Lần đầu mỗi ngôn ngữ, PaddleOCR tải model (~230 MB tổng) về `%USERPROFILE%\.paddlex\official_models`.
Ảnh mẫu sinh lại bằng `scripts\generate_ocr_samples.py`.

## API OCR (Phase 4.3)

```powershell
curl.exe -X POST "http://127.0.0.1:8000/ocr?lang=ja" -H "X-MangaLens-Client: extension" -H "Content-Type: image/png" --data-binary "@..\test-pages\ocr-samples\ja_vertical.png"
```

Hoặc mở `/docs` → **POST /ocr** → *Try it out* (điền `extension` vào ô X-MangaLens-Client, chọn file ảnh).
Body = bytes ảnh PNG/JPEG/WebP (≤ 10 MB, cạnh ≤ 4096 px). Request đầu tiên sau khi bật server chậm ~3 s (nạp model).

## Test

```powershell
.venv\Scripts\python -m pytest
```

## Bảo mật (xem `app/security.py`)

| Lớp | Chặn được gì |
|---|---|
| Chỉ nghe `127.0.0.1` | Máy khác trong mạng LAN |
| Header bắt buộc `X-MangaLens-Client: extension` (trừ /health, /docs) | Trang web lạ gọi API (trình duyệt chặn bằng CORS preflight) |
| Không trả header CORS | Trang web lạ đọc kết quả |
| `TrustedHostMiddleware` (Host = 127.0.0.1 / localhost) | DNS rebinding |

## Cấu trúc

```
backend/
├─ app/
│  ├─ __main__.py      # python -m app (--host, --port)
│  ├─ main.py          # create_app(): middleware + routers
│  ├─ config.py        # MANGALENS_HOST / MANGALENS_PORT
│  ├─ security.py      # header bắt buộc, danh sách Host hợp lệ
│  ├─ api/health.py    # GET /health
│  ├─ api/ocr.py       # POST /ocr
│  └─ ocr/             # types.py, base.py (OcrEngine), decode.py, paddle_engine.py (PaddleOCR)
├─ scripts/           # generate_ocr_samples.py, ocr_try.py
├─ tests/             # test_api.py, test_ocr_api.py (engine giả + 1 test thật), test_ocr_engine.py
├─ requirements.txt    # fastapi, uvicorn, paddlepaddle, paddleocr, truststore
├─ requirements-dev.txt# + pytest, httpx2 (test)
└─ pyproject.toml      # cấu hình pytest
```
