# MangaLens AI

Extension Chrome dịch chữ trong ảnh manga / manhwa / manhua sang tiếng Việt:
khoanh vùng trên ảnh → OCR → AI dịch → hiển thị kết quả ngay trên trang.

> Trạng thái: **Phase 1 hoàn tất** — khung extension (popup, options, content script, background, messaging).
> OCR và dịch chưa có. Chi tiết: [docs/PROGRESS.md](docs/PROGRESS.md).

## Kiến trúc

```
Popup / Options (React) ──message──► Background service worker ──HTTP──► Backend Python (Phase 4)
                                         │  ▲                              127.0.0.1:8000
                                  message│  │message                       OCR + LLM dịch
                                         ▼  │
                                Content script (Shadow DOM trên trang truyện)
```

- `extension/` — Chrome extension (WXT + React + TypeScript + Tailwind). Xem [extension/README.md](extension/README.md).
- `backend/` — FastAPI + PaddleOCR + LLM (chưa có, Phase 4).
- `test-pages/` — trang HTML để test thủ công.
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
