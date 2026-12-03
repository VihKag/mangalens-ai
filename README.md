# MangaLens AI

Extension Chrome dịch chữ trong ảnh manga / manhwa / manhua (Nhật, Hàn, Trung, Anh) sang tiếng Việt
hoặc ngôn ngữ khác: khoanh vùng hoặc "Dịch ảnh đang thấy" → OCR → AI dịch → xoá chữ gốc và vẽ bản dịch
lấp đầy bong bóng thoại ngay trên trang. File PDF mở trong trình xem riêng của MangaLens (pdf.js).

> Trạng thái: Phase 9 (đang làm) + mở rộng 2026-12-03 (ngôn ngữ đích, bong bóng, PDF).
> Chi tiết: [docs/PROGRESS.md](docs/PROGRESS.md).

## Kiến trúc

```
Popup / Options (React) ──message──► Background service worker ──HTTP──► Backend Python (Phase 4)
                                         │  ▲                              127.0.0.1:8000
                                  message│  │message                       OCR + LLM dịch
                                         ▼  │
                                Content script (Shadow DOM trên trang truyện)
```

- `extension/` — Chrome extension (WXT + React + TypeScript + Tailwind). Xem [extension/README.md](extension/README.md).
- `backend/` — FastAPI chạy local (`/health` đã có; OCR ở Phase 4, dịch ở Phase 5). Xem [backend/README.md](backend/README.md).
- `test-pages/` — trang HTML + ảnh SVG tự vẽ để test thủ công; chạy bằng `python test-pages/serve.py` (cổng 5500).
- `docs/` — tiến độ, checklist test.

## Chạy thử

Yêu cầu: Node 20+ (đang dùng 24), Chrome 116+.

```powershell
cd extension
npm install
npm run build
```

Chrome → `chrome://extensions` → bật **Developer mode** → **Load unpacked** → chọn `extension/.output/chrome-mv3`.

Phím tắt: `Alt+Shift+M` mở popup · `Alt+Shift+L` kích hoạt trên trang hiện tại.

## Quyền (permissions)

| Quyền | Dùng để |
|---|---|
| `activeTab` | Quyền tạm thời trên tab hiện tại, chỉ khi user bấm icon/phím tắt |
| `scripting` | Inject content script khi user kích hoạt |
| `storage` | Lưu settings |
| `http://127.0.0.1/*` | Gọi backend chạy trên máy local |

Extension **không** đọc trang web nào khi chưa được user kích hoạt, và không lưu API key (key nằm ở backend).
