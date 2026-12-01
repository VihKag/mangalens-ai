# MangaLens AI — Extension

Chrome extension (Manifest V3) viết bằng WXT + React + TypeScript + Tailwind v4.
Xem hướng dẫn chung ở [README gốc](../README.md) và tiến độ ở [docs/PROGRESS.md](../docs/PROGRESS.md).

## Lệnh

| Lệnh | Tác dụng |
|---|---|
| `npm install` | Cài dependency (tự chạy `wxt prepare` để sinh types trong `.wxt/`) |
| `npm run dev` | Dev server + mở Chrome có sẵn extension, hot reload |
| `npm run build` | Build bản thật ra `.output/chrome-mv3` |
| `npm run compile` | Kiểm tra TypeScript (không build) |
| `npm run test` | Chạy unit test (Vitest) một lần; `npm run test:watch` để chạy lại khi sửa file |
| `npm run check` | `compile` + `test` + `build` — chạy trước mỗi commit |
| `npm run zip` | Đóng gói `.zip` để nộp Chrome Web Store (Phase 10) |

## Cấu trúc `src/`

| Thư mục | Nội dung |
|---|---|
| `entrypoints/` | Các "điểm vào" WXT: `background.ts`, `popup/`, `options/`, `content/` |
| `background/` | Logic chạy trong service worker (activate tab, health check) |
| `messaging/` | Hợp đồng message (`protocol.ts`) + hàm gửi/nhận có kiểu (`core.ts`) |
| `storage/` | Định nghĩa storage item (key + giá trị mặc định) |
| `components/` | Component React dùng chung từ 2 entrypoint trở lên |
| `hooks/` | React hook dùng chung |
| `lib/` | Hàm thuần / tiện ích không phụ thuộc React |
| `types/` | Type + hằng số, không gọi Chrome API |
| `assets/styles/` | `tokens.css`, `tailwind.css` (trang), `content-ui.css` (Shadow DOM, đơn vị px) |

Alias import: `@/…` → `src/…`, `@@/…` → thư mục `extension/`.
