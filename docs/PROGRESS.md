# MangaLens AI — Nhật ký tiến độ

> Dán file này vào đầu cuộc hội thoại mới với Claude để tiếp tục đúng chỗ
> (xem mục "Tiếp tục trong cuộc hội thoại mới" ở cuối).

## Trạng thái hiện tại

- **Phase:** 9 — Vùng nhiều bong bóng, dịch cả ảnh, OCR chữ khó (bắt đầu 2026-12-02; Phase 8 xong về code)
- **Tạm dừng (2026-12-08, user yêu cầu "deploy backend"):** E7 backend trên Hugging Face Space cho riêng user (token bí mật) — code + Dockerfile đã commit (6067f10) nhưng KHÔNG deploy được: tạo Space Docker bị HF từ chối (402, CPU miễn phí cho Gradio/Docker Space giờ chỉ dành cho tài khoản PRO). User chọn "Dừng, chạy trên máy" — xem mục "Mở rộng 2026-12-08 (2)"
- **Trước đó (2026-12-08, user yêu cầu):** E6 cache OCR + dịch cả ảnh từ file + dịch trước ảnh kế tiếp — xem mục "Mở rộng 2026-12-08" (đã commit). Cùng đợt quay video demo (`docs/demo/mangalens-demo.mp4`, chưa commit) đã sửa 3 lỗi hiển thị: mask xoá chữ theo cỡ dòng, lấp lỗ khi tìm lòng bong bóng, không bẻ từ theo ký tự
- **Trước đó (2026-12-07, user yêu cầu):** E4 trải nghiệm chờ khi dịch (tiến trình chung + nhãn chờ trên ảnh + nút Huỷ + xoá chữ sớm) và E5 thu nhỏ panel — xem mục "Mở rộng 2026-12-07" (đã commit). README gốc viết lại bằng tiếng Anh; repo đã lên GitHub `VihKag/mangalens-ai`
- **Trước đó (2026-12-03, ngoài kế hoạch Phase 9 — user yêu cầu):** E1 chọn ngôn ngữ nguồn (+ tiếng Anh) và ngôn ngữ đích (vi/en/ja/ko/zh); E2 bản dịch lấp đầy lòng bong bóng thoại; E3 trình xem PDF của MangaLens (pdf.js) — xem mục "Mở rộng 2026-12-03" (đã commit)
- **Trước đó:** 9.3 — nút "🖼 Dịch ảnh đang thấy" (Alt+Shift+A): vùng = phần nhìn thấy của mỗi ảnh đang hiện (hoặc ảnh đang chọn) → chụp → OCR → bong bóng → dịch → vẽ, không khoanh tay; OCR thu cạnh dài ảnh về 960 px cho bước phát hiện chữ; timeout OCR 60 s (đã commit)
- **Dịch thật đã chạy (2026-12-02):** user thay GROQ_API_KEY mới → `POST /translate` 200 qua `groq/openai/gpt-oss-120b`; chuỗi OCR → dịch trên 5 ảnh mẫu JA/KO/ZH đúng nghĩa (`scripts/pipeline_try.py`), 0.9–1.4 s/request (request đầu tiên 14.7 s); test tích hợp OCR của extension với backend thật đạt
- **Bước tiếp theo:** user thử trên Chrome thật E1–E3 (chọn "Dịch sang", chế độ Trong ảnh, mở một file PDF) + `test-pages/whole-image.html` (9.3) + ảnh truyện thật (Phase 7–9 chưa ai thử trên Chrome). Sau đó 9.4 (OCR chữ khó — thử `PP-OCRv5_mobile_det` làm phương án dự phòng khi model chính đọc 0 dòng, xem D42)
- **Chế độ làm việc từ 2026-12-02:** user yêu cầu "làm các bước tiếp theo, bỏ qua phần kiểm thử" → không viết checklist thủ công / không kiểm chứng dài trên trình duyệt; vẫn chạy typecheck + unit test + build trước mỗi commit
- **Git:** branch `main`, mỗi bước một commit (Conventional Commits). Phase 1: 6356766 · Phase 2: 2a9f0e9, 2c58a01, d6eb0e1, 5c285b0, fca81d7, 38634d6 · Phase 3: cb11b42, e7dd3b0, fe1f379, b4baf51, 8c8ac83, 16a7919
- **Quy trình duyệt:** user cho phép Claude tự commit một bước khi typecheck + unit test + build + kiểm tra trên trình duyệt preview đều đạt; phần không kiểm được trong preview (chụp màn hình thật, zoom thật) được liệt kê để user thử sau

## Quyết định kiến trúc (đã xác nhận 2026-12-01)

| ID | Quyết định |
|---|---|
| D1 | WXT (Vite) + React + TypeScript strict + Tailwind; UI trong content script đặt trong Shadow DOM |
| D2 | Backend local Python FastAPI; OCR = PaddleOCR (manga-ocr ở Phase 9) |
| D3 | LLM provider abstraction: Groq chính, Gemini free dự phòng, KHÔNG dùng DeepSeek (zero budget) |
| D4 | MVP chụp vùng bằng `chrome.tabs.captureVisibleTab`; fetch ảnh gốc để sau |
| D5 | Mọi network call đi qua background service worker; API key chỉ nằm trong `.env` của backend |
| D6 | Không PostgreSQL / tài khoản trong MVP; dùng `chrome.storage` + IndexedDB |

Quyết định phát sinh trong Phase 1–3:

| ID | Quyết định | Lý do |
|---|---|---|
| D7 | Source trong `extension/src/` (`srcDir: 'src'`) | Gom code, alias `@/` gọn |
| D8 | Content script **inject theo yêu cầu** (`registration: 'runtime'`, không `matches`) | Không xin host permission; chỉ chạy khi user kích hoạt |
| D9 | CSS content UI = `content-ui.css?inline`, theme Tailwind đổi sang **px** | Không cần web_accessible_resources; không phụ thuộc font-size của trang |
| D10 | Messaging tự viết, có kiểu (`messaging/protocol.ts`) thay vì thêm thư viện | Ít dependency, dễ hiểu; tiền tố `bg:` / `content:` = người nhận |
| D11 | Zustand chỉ dùng từ 2.4 (store `src/stores/imageSelection.ts`) | State chọn ảnh được đọc/ghi từ cả code DOM thuần (pickMode) lẫn React |
| D12 | Chế độ chọn ảnh là chế độ BẬT/TẮT (nút + Esc), không luôn bật | Luôn chặn click trên ảnh sẽ phá link "trang sau" của web truyện |
| D13 | Tô viền bằng overlay `position: fixed` trong Shadow DOM, không sửa style `<img>` | Giữ nguyên DOM trang; `clip-path` theo khung cuộn cha |
| D14 | Phân loại `pixelAccess` (readable/tainted) theo đúng luật CORS của trình duyệt, KHÔNG thử canvas khi quét | Luật là tất định (cùng origin, hoặc có crossorigin + đã tải ⇒ đọc được); thử canvas cho 300 ảnh tốn thời gian. Đã đối chiếu 4/4 với `getImageData` thật |
| D15 | Server trang test = `test-pages/serve.py` (http.server + `Access-Control-Allow-Origin: *`) | Cần để test ảnh cross-origin có CORS (case 9) |
| D16 | Unit test bằng **Vitest 4.1.12** + `WxtVitest()` cho hàm thuần (geometry, coordinates); `npm run check` = compile + test + build | Phép tính toạ độ dễ sai, khó soát bằng mắt; Vitest 4 là bản WXT dùng để tự test |
| D17 | Device px làm tròn RA NGOÀI (floor trái/trên, ceil phải/dưới); natural px tính qua khung ảnh thực (object-fit/position, border, padding) | Không cắt mất nửa pixel chữ ở mép; vùng rơi vào viền trống của contain bị bỏ |
| D18 | Tỉ lệ cắt ảnh chụp = `chiều rộng ảnh chụp ÷ window.innerWidth` (đo từ ảnh thật), không dùng thẳng devicePixelRatio | Chrome làm tròn kích thước ảnh chụp khi dpr lẻ (1.1, 1.25…) |
| D19 | Giấu UI khi chụp bằng React (`isCapturing` → class `invisible` trên gốc của ContentApp), KHÔNG bằng style trên host | `:host { all: initial !important }` của WXT thắng mọi style (kể cả inline !important) đặt từ bên ngoài shadow root |
| D20 | "Chụp tất cả" gom các vùng cùng nằm TRỌN trên màn hình vào MỘT lần `captureVisibleTab`, cách nhau ≥ 550 ms | Chrome giới hạn 2 lần chụp/giây; ít lần chụp = nhanh hơn, ít chớp UI hơn |
| D22 | Backend local: nghe `127.0.0.1`; mọi endpoint trừ /health, /docs bắt buộc header `X-MangaLens-Client: extension`; KHÔNG bật CORS; `TrustedHostMiddleware` chỉ nhận Host 127.0.0.1/localhost | Trang web lạ không gọi được API (preflight bị 403) nên không "đốt" quota LLM; chặn DNS rebinding. Kiểm chứng: fetch từ trang 127.0.0.1:5500 → `Failed to fetch`, log server `OPTIONS /ocr 403` |
| D23 | `/health` trả `service: "mangalens-backend"`; extension kiểm tra field này chứ không chỉ HTTP 200 | Cổng 8000 trên máy user đang bị một chương trình python khác chiếm → tránh báo "Đã kết nối" nhầm |
| D24 | OCR = PaddleOCR 3.7 (`paddlepaddle` 3.3.1 CPU) với `enable_mkldnn=False`; pipeline tạo lười + giữ lại theo ngôn ngữ; `truststore.inject_into_ssl()` trước khi import để tải model qua Avast | oneDNN trong Paddle 3.3.1 lỗi `ConvertPirAttribute2RuntimeAttribute` với PP-OCRv6 trên máy này; Avast giả chứng chỉ HTTPS |
| D25 | KHÔNG phóng to ảnh vùng trước OCR (mặc định) | Thử ×2 trên ảnh mẫu: độ chính xác vẫn 100% nhưng chậm 2–3 lần (KO 1.26 s → 3.57 s). Xem lại ở 4.6 với ảnh truyện thật |
| D26 | `POST /ocr?lang=ja\|ko\|zh`: body = bytes ảnh (`Content-Type: image/png\|jpeg\|webp`), KHÔNG multipart; JSON camelCase `{lang, engine, text, elapsedMs, image{width,height}, lines[{text, score, box[x1,y1,x2,y2]}]}`; giới hạn 10 MB và cạnh 4096 px; lỗi 400/413/415/422 | Không cần python-multipart; phía extension chỉ `fetch(url, {body: blob})`; camelCase khớp TypeScript |
| D27 | `OcrEngine` Protocol + engine đặt trong `app.state`, `create_app(ocr_engine=…)`; OCR chạy qua `run_in_threadpool`, engine khoá `_predict_lock` (1 ảnh mỗi lúc) | Test API dùng engine giả (nhanh, không cần model); server vẫn trả /health trong lúc OCR; pipeline Paddle không đảm bảo an toàn đa luồng |
| D28 | OCR từ extension: content → `bg:ocrImage {dataUrl, lang}` → background `backendFetch` POST /ocr (timeout 20 s, mọi lỗi → câu tiếng Việt), kiểm tra hình dạng JSON (`isOcrResult`) trước khi tin | D5; request đầu ~3 s; không tin dữ liệu từ mạng |
| D29 | Kết quả OCR lưu ở `stores/ocr.ts` kèm `capturedAt` của ảnh đã dùng; `freshOcr()` bỏ kết quả nếu ảnh chụp đã đổi | Vùng di chuyển → ảnh cũ bị xoá → OCR cũ hết đúng, mà không cần store vùng gọi sang store OCR |
| D30 | Dịch: `POST /translate` nhận NHIỀU vùng một lần `{lang, style, items[{id,text}], glossary, context}` → `{items[{id,translation}], provider, model, elapsedMs}`; provider `GroqProvider` (OpenAI-compatible, mặc định `openai/gpt-oss-120b`, `response_format: json_object`) → `GeminiProvider` (`gemini-2.5-flash`, `responseMimeType: application/json`, key trong header); KHÔNG có DeepSeek; key đọc từ `backend/.env` (loader tự viết, không commit); HTTP bằng urllib (không thêm dependency) | Zero budget; ít request/phút trên free tier; AI thấy cả mạch hội thoại; model lấy theo dự án MultiAgent đang chạy được |
| D31 | Lỗi 429/5xx/mạng → thử provider kế; JSON hỏng/thiếu id → hỏi lại 1 lần cùng provider; không có key → 503 kèm hướng dẫn | R5/R6 ở Phase 0 |
| D32 | Cache bản dịch trong `chrome.storage.local` (khoá SHA-256 của lang\|style\|từ điển liên quan\|chữ gốc, tối đa 3000 mục, xoá cũ nhất) — chưa dùng IndexedDB | Mỗi mục vài trăm byte; API đơn giản; đổi phong cách/từ điển tự ra khoá mới |
| D35 | Phase 7 vẽ bản dịch bằng phần tử HTML `position: fixed` trong Shadow DOM (không sửa ảnh trang); `inImage` che hộp bao các dòng OCR (+15 % lề, nới ngang tới tỉ lệ 0.8 nếu chữ gốc dọc/hẹp), cỡ chữ = lớn nhất vừa khung (tìm nhị phân, đo bằng canvas cùng font) | Không cần quyền tải ảnh gốc; bám ảnh khi cuộn/zoom như khung vùng; xoá chữ thật (inpainting) để Phase 8 |
| D34 | Bản dịch gắn với chữ gốc đã dùng (`sourceText`); sửa chữ OCR → bản dịch cũ ẩn, phải dịch lại. Dịch 1 vùng lẻ kèm ≤ 5 câu gốc của vùng trước làm ngữ cảnh | Không hiện bản dịch sai lệch với chữ đang thấy; giữ mạch hội thoại khi dịch lẻ |
| D33 | Từ điển = văn bản `gốc = dịch # ghi chú` lưu `local:glossary`; chỉ gửi AI các mục xuất hiện trong chữ cần dịch | Dễ dán/sao lưu; tiết kiệm token free tier |
| D36 | Phase 8 xoá chữ bằng **OpenCV** (`cv2.inpaint` Telea, bán kính 3) ở backend, KHÔNG dùng LaMa/AI: mask = pixel lệch > 48 so với trung vị viền mỗi khung dòng OCR (nới ~8 % cạnh ngắn, ≥ 3 px), nở 2 px; viền khung lốm đốm (phân vị 75 > 24) → mask cả khung | Zero budget, chạy CPU vài ms/vùng, OpenCV có sẵn (PaddleOCR kéo theo); LaMa cần PyTorch ~1 GB + model ~200 MB — chỉ đáng khi chữ đè tranh phức tạp. Thử 5 ảnh mẫu: chữ biến mất sạch, 1–5 ms |
| D38 | Mask Phase 8.3: mực chữ = lệch nền ≥ 50 % mức lệch đậm nhất (p99) trong khung (≥ 48); mảng nối liền chạm mép khung nới: < 50 % nằm trong khung OCR gốc → giữ cả mảng, ngược lại chỉ xoá phần trong khung (phần giữ được bảo vệ khỏi bước nới mask); "lốm đốm" = số lần đổi mực↔nền dọc chu vi > 0.08/px → mask cả khung, rồi nếu hoa văn quanh khung lặp đều (dời (dx,dy) ≤ 16 px, sai lệch < 25 % độ lệch chuẩn) → chép lại từ chỗ cách k chu kỳ thay cho Telea | Đo trên `test-pages/inpaint-samples` (6 mẫu tự vẽ có bản sạch): nét tranh nhạt 158 % → 30 %, viền bong bóng 17 % → 13 %, screentone 123 % → 0 %; ngưỡng tuyệt đối cũ coi nét tranh xám là chữ; phép thử phân vị cũ coi viền bong bóng chạy dọc mép khung là "lốm đốm" |
| D39 | Thứ tự đọc tính ở BACKEND sau OCR, độc lập engine (`app/ocr/layout.py`); `/ocr` giữ `lines` (đã sắp) và thêm `blocks` (chỉ số vào `lines`), `text` = khối cách nhau "

"; hướng đọc theo ngôn ngữ: ja phải→trái, ko/zh trái→phải | Mọi engine (PaddleOCR, manga-ocr sau này) dùng chung; trường mới chỉ THÊM nên extension cũ vẫn đọc được; dòng trống giữa khối giúp LLM tách câu từng bong bóng |
| D40 | Vùng nhiều bong bóng KHÔNG đổi cấu trúc store: chữ gốc và bản dịch của vùng = các đoạn cách nhau dòng trống (khớp `text` của /ocr, D39); dịch thì mỗi đoạn một mục `vùng#i` rồi nối lại; vẽ thì đoạn thứ i vào khung khối thứ i khi số đoạn = số khối, ngược lại vẽ cả vùng | Sửa tay (chữ OCR / bản dịch) vẫn là một ô văn bản, chỉ cần giữ dòng trống; AI không thể gộp/tách nhầm bong bóng vì mỗi bong bóng một id; cache theo từng bong bóng nên dịch lại vùng chỉ gọi AI cho bong bóng mới |
| D41 | "Dịch ảnh đang thấy" tạo vùng THƯỜNG (không có loại vùng riêng) = phần nhìn thấy của ảnh rồi đi đúng đường chụp → OCR → dịch → vẽ như vùng khoanh tay; ảnh cao hơn màn hình → dịch từng đoạn đang thấy (bấm lại sau khi cuộn) | captureVisibleTab chỉ chụp phần trên màn hình (D4); dùng lại toàn bộ 9.1–9.2, xoá chữ, panel sửa tay; vùng tự tạo sửa/xoá được như vùng thường |
| D42 | GIỮ model phát hiện chữ mặc định (ja/zh PP-OCRv6_medium_det, ko PP-OCRv5_server_det), KHÔNG đổi sang `PP-OCRv5_mobile_det` | Đo 2026-12-02 bằng `scripts/det_bench.py` (user đồng ý tải 4.8 MB): mobile nhanh ~2.5× (1120×1040: 8.5 → 3.2 s; 2240×2080: 17.1 → 7.2 s) nhưng bong bóng mẫu 5/5 → 3/5, trang nhiều bong bóng 3/3 → 1/3: tiếng Hàn hỏng hẳn (chỉ ra "."), tiếng Nhật sót cột ngắn "よ…" và "！"; tiếng Trung đúng. Riêng mẫu screentone: mobile tìm 2 dòng, mặc định 0 → ứng viên dự phòng ở 9.4 |
| D43 | Ngôn ngữ ĐÍCH (`targetLang` của /translate, mặc định `vi`): đích `vi` giữ nguyên prompt tiếng Việt đã thử thật; đích khác dùng prompt tiếng Anh (hướng dẫn phong cách riêng, không có luật xưng hô kiểu Việt; đích zh = giản thể); nguồn = đích → 422. Extension: setting `sync:targetLang`, khoá cache đích `vi` giữ dạng cũ (cache có sẵn dùng tiếp), đích khác `"ja>en"`; bản dịch lưu kèm `targetLang`, đổi đích → bản cũ ẩn. Nguồn thêm `en` (PaddleOCR `lang="en"` dùng chung PP-OCRv6 đã tải, không tải thêm) | User: "cho chọn ngôn ngữ dịch từ ngôn ngữ nào ra ngôn ngữ nào", chọn "mọi ngôn ngữ đã hỗ trợ" + thêm nguồn tiếng Anh |
| D44 | Bong bóng: `/inpaint` trả thêm `bubbles` (mỗi khung dòng → hình chữ nhật lớn nhất trong lòng bong bóng chứa nó, hoặc null) — loang màu (`cv2.floodFill`, ±24/kênh) từ tâm khung dòng trên ẢNH ĐÃ XOÁ CHỮ; bỏ nếu không phủ ≥ 90 % khung dòng (nền nhiễu) hoặc > 50 % ảnh và chạm ≥ 2 cạnh (nền mở / khoanh sát); chừa lề 6 %. Extension vẽ đoạn dịch vào khung bong bóng khi mọi dòng của đoạn cùng một bong bóng (`bubbleArea`), không thì như cũ. Mặc định `displayMode` đổi sang `inImage` | User: "dịch và hiển thị đè lên bóng chat luôn để tăng trải nghiệm người đọc"; chữ gốc dọc/hẹp làm bản dịch co rất nhỏ; widenBox cũ có thể tràn khỏi bong bóng |
| D46 | "Lượt" xử lý (`stores/job.ts`): chụp → đọc chữ → dịch là một lượt dù bắt đầu từ nút / phím nào; hàm ngoài cùng mở lượt (`joinJob` → `owner`), hàm lồng dùng chung id. Huỷ = kết thúc lượt + trả trạng thái OCR / dịch về `idle` ngay; request đang gửi vẫn chạy nốt ở backend nhưng `isJobLive(id)` sai → bỏ kết quả. Tiến trình tính từ trạng thái các bước có sẵn (`features/progress/progress.ts`, hàm thuần): bước dịch là một request → thanh không xác định. Chế độ "Trong ảnh": đọc chữ xong vùng nào gửi xoá chữ vùng đó ngay (song song lúc AI dịch) | User: "cải thiện trải nghiệm sử dụng khi đợi extension dịch"; trước đó chỉ có chữ trên nút, lỗi "không thấy ảnh" không hiện ở đâu khi chưa có vùng, xoá chữ phải chờ có bản dịch |
| D47 | Thu nhỏ panel: setting `local:panelMinimized` (trạng thái giao diện của máy, nhớ giữa các trang); thu nhỏ = viên thuốc góc phải dưới (logo + vòng tiến trình, bước + giây, Huỷ / 🖼 dịch ảnh đang thấy, ▴ mở rộng). Nút – trên panel, Alt+Shift+N; bấm icon / Alt+Shift+L (`content:show`) hoặc nút "MangaLens" của trình xem PDF → mở rộng lại | User: "cho phép thu nhỏ phần panel"; panel rộng 320 px che truyện khi đọc |
| D48 | Pixel từ FILE ảnh khi đọc được, chụp màn hình chỉ là dự phòng: `fetch(currentSrc)` trong content script (cùng origin, blob:/data:, CORS, trình xem PDF) → không được thì `bg:fetchImage` (cần quyền host cho origin ảnh: activeTab, hoặc quyền TUỲ CHỌN `<all_urls>` user tự bật ở Cài đặt › Tốc độ) → không được nữa thì chụp phần đang thấy như cũ. Ảnh hợp lệ (`planFullImage`: cạnh ngắn ≥ 200, tỉ lệ ≤ 2,5 — dải webtoon vẫn dịch từng đoạn; cạnh dài > 2400 thu nhỏ) → vùng `{0,0,1,1}` gắn sẵn ảnh. Cache OCR ở background theo SHA-256(phiên bản, ngôn ngữ, đúng từng byte ảnh) trong storage.local (300 mục, LRU) + gộp request đang chạy cho cùng ảnh. Dịch trước: chỉ bật sau lượt dịch THÀNH CÔNG đầu tiên trên trang; ảnh đang hiện chưa dịch + N ảnh kế (`sync:prefetchCount`, mặc định 2, 0 = tắt) theo thứ tự đọc; tuần tự, chờ lượt của user xong mới gửi bước tiếp, không đụng trạng thái panel, lỗi thì bỏ qua; bỏ qua ảnh đã có vùng; mỗi ảnh thử 1 lần mỗi phiên | User chọn "Cache + dịch trước" sau đề xuất cải tiến: OCR 7–10 s/trang là phần chờ lớn nhất; ảnh chụp màn hình lệch theo vị trí cuộn nên không cache được và không chụp được ảnh ngoài màn hình |
| D49 | Backend trên cloud = Hugging Face Space (Docker, CPU miễn phí), CHỈ user dùng: header bí mật `X-MangaLens-Token` = secret `MANGALENS_ACCESS_TOKEN` (≥ 16 ký tự, so bằng `hmac.compare_digest`; không dùng `Authorization` vì Space riêng tư của HF đã dùng). `MANGALENS_ALLOWED_HOSTS` mở ra ngoài 127.0.0.1 mà thiếu token → backend từ chối khởi động. `/`, `/health`, `/docs` công khai; `/health` trả `auth` (not-required / ok / invalid). Space công khai (code đã public trên GitHub), key LLM + token đặt bằng Secrets của Space — user tự nhập. Dockerfile tải sẵn model OCR lúc build. Extension: URL backend nhận thêm `https://<tài-khoản>-<space>.hf.space` (host_permissions `https://*.hf.space/*`), token lưu `local:backendToken` (không đồng bộ), health check cloud chờ 15 s | User: "deploy backend" → chọn "Lên cloud miễn phí", rồi "Chỉ mình tôi dùng" (2026-12-08). Bỏ phương án public dùng quota của user cho mọi người: token nhúng trong extension công khai thì ai cũng lấy được |
| D45 | PDF: trang của extension `/pdf-viewer.html` (pdfjs-dist 6.5.438, worker + cmaps/standard_fonts/wasm/iccs chép từ node_modules khi build qua hook `build:publicAssets`, không tải từ mạng). Mỗi trang = `<img>` (JPEG 0.92, rộng ≥ 2× bề rộng hiển thị, tối đa 3000 px, vẽ lười khi sắp cuộn tới, vẽ lại khi phóng to); panel = đúng `ContentApp` trong Shadow DOM; `bg:captureRegions` được thay tại chỗ (`overrideBackgroundHandler`) bằng cắt từ ảnh trang. Mở: kích hoạt trên tab URL đuôi `.pdf` → background tải file ngay (nhờ activeTab), cất Cache Storage (giữ 3 file) → `?id=`; tải lỗi → `?file=<url>`; content script gặp `document.contentType === 'application/pdf'` → `bg:openPdf`; popup có nút "📄 Mở file PDF" (chọn / kéo thả) | Extension không vẽ được lên trình xem PDF của Chrome; không xin thêm quyền nào; ảnh trang nét hơn ảnh chụp màn hình → OCR tốt hơn |
| D37 | `POST /inpaint?boxes=x1,y1,x2,y2;…` body = ảnh (như D26), trả JSON `{engine, image (PNG data URL), width, height, background [R,G,B], maskRatio, elapsedMs}`; extension tự gửi (hàng đợi tuần tự) cho vùng đang hiện ở chế độ inImage, kết quả/lỗi gắn `capturedAt` (như D29); ảnh chụp một phần (partial) không xoá chữ | Dùng lại khung dòng OCR có sẵn, không OCR lại; data URL dùng thẳng làm `<img src>`; lỗi chỉ chặn ảnh đang lỗi, chụp lại thì tự thử lại |
| D21 | Phím tắt trong trang (chỉ khi panel mở) so `event.code` (phím vật lý), dạng Alt+Shift+chữ; mũi tên/Delete chỉ bắt khi đang chỉnh một vùng; bỏ qua khi đang gõ trong ô nhập | Bộ gõ tiếng Việt và Alt/Shift làm `event.key` thay đổi; không cướp phím của trang truyện |

## Phiên bản (lock thực tế)

| Package | Version | Ghi chú |
|---|---|---|
| Node | 24.12 | npm 11.6 |
| Chrome | 158 | `minimum_chrome_version` = 116 |
| wxt | 0.21.5 | |
| vite | 8.4.0 | do WXT kéo về |
| react / react-dom | 19.3.1 | |
| @wxt-dev/module-react | 1.2.2 | |
| vitest | 4.1.12 | devDependency, thêm ở 3.3 (bản WXT dùng; Vitest 5 có nhưng chưa dùng) |
| zustand | 5.1.0 | thêm ở 2.4 |
| pdfjs-dist | 6.5.438 | trình xem PDF (2026-12-03); worker 1.3 MB + dữ liệu phụ ~3.7 MB trong bản build |
| tailwindcss / @tailwindcss/vite | 4.3.5 | Tailwind v4: cấu hình bằng CSS (`@theme`), không còn tailwind.config.js |
| typescript | 5.9.3 | **Không lên 7.x** — TS 7 là bản native (Go), template WXT vẫn dùng 5.9 |
| Python (máy) | 3.14 mặc định + **3.12.10** (`py -3.12`) | Backend dùng venv 3.12 (`backend/.venv`) |
| fastapi / uvicorn | 0.165.0 / 0.54.0 | backend, thêm ở 4.1 (starlette 1.10, pydantic 2.14) |
| pytest / httpx2 | 9.2.0 / 2.16.2 | backend dev; Starlette 1.x khuyên dùng `httpx2` cho TestClient |
| paddlepaddle / paddleocr / paddlex | 3.3.1 / 3.7.0 / 3.7.2 | OCR, CPU; kéo theo numpy 2.3.5, opencv-contrib 4.10, pillow 13 |
| truststore | 0.10.5 | HTTPS qua kho chứng chỉ Windows (Avast) |
| Model OCR | ~231 MB | `%USERPROFILE%\.paddlex\official_models`: PP-OCRv6_medium_det/rec (JA, ZH), PP-OCRv5_server_det + korean_PP-OCRv5_mobile_rec (KO) — tải từ HuggingFace lần đầu |

## Tổng kết Phase 1

**Kết quả:** extension MV3 chạy được với popup, options, content script (Shadow DOM), background và typed messaging. Chưa có OCR / dịch.

| Bước | Nội dung |
|---|---|
| 1.1 | Kiểm tra môi trường |
| 1.2 | Scaffold WXT React template, TS strict + `noUnused*` |
| 1.3 | Tailwind v4 qua plugin Vite; token màu `brand-*` |
| 1.4 | Manifest: `activeTab`, `scripting`, `storage`, host `http://127.0.0.1/*`, Chrome ≥116, phím tắt |
| 1.5 | `src/`; popup + `useStorageItem` (WXT storage, watch + validate) |
| 1.6 | Options page (tab riêng): phong cách dịch, display mode, backend URL (validate), khôi phục mặc định |
| 1.7 | Content script inject theo yêu cầu; UI React trong `createShadowRootUi` + `isolateEvents`; CSS px |
| 1.8 | Typed messaging; background: `bg:healthCheck`, `bg:activateTab`; phím tắt Alt+Shift+L; badge lỗi |
| 1.9 | `npm run check`, README, `docs/TEST-CHECKLIST.md`, tổng kết này |

**Settings hiện có** (`chrome.storage.sync`): `translationStyle` (natural|casual|formal|literal|manga), `displayMode` (popup|inImage — cả hai chạy từ Phase 7; panel có ô chọn nhanh), `backendUrl` (mặc định `http://127.0.0.1:8000`), `sourceLang` (ja|ko|zh|en, mặc định ja — từ 4.4; en từ 2026-12-03), `targetLang` (vi|en|ja|ko|zh, mặc định vi — 2026-12-03), `inpaintText` (boolean, mặc định true — Phase 8, ô "Xoá chữ gốc" trên panel khi ở chế độ Trong ảnh).

**Message hiện có** (`src/messaging/protocol.ts`):

| Message | Người gửi → nhận | Request → Response |
|---|---|---|
| `bg:healthCheck` | popup → background | — → `{status, url, latencyMs?, error?}` |
| `bg:activateTab` | popup → background | `{tabId}` → `{action: 'injected' \| 'shown'}` |
| `bg:ocrImage` | content → background | `{dataUrl, lang}` → `OcrResult {lang, engine, text, elapsedMs, image, lines[{text, score, box}]}` (gọi backend POST /ocr) |
| `bg:captureRegions` | content → background | `{rects[] (CSS px), viewportWidth}` → `{scale, crops[]: {dataUrl (PNG), width, height}}` — 1 lần chụp, nhiều mảnh |
| `bg:inpaint` | content → background | `{dataUrl, boxes[[x1,y1,x2,y2]]}` → `{engine, dataUrl (đã xoá chữ), width, height, background [R,G,B], maskRatio, elapsedMs}` (gọi backend POST /inpaint — Phase 8) |
| `content:ping` | background → content | — → `{ready: true}` |
| `content:show` | background → content | — → — |
| `content:getImageStats` | popup → content | — → `PageImageStats` |

**Phím tắt:** Alt+Shift+M mở popup · Alt+Shift+L kích hoạt trên trang. Trong trang (panel mở): R khoanh vùng · C chụp · O đọc chữ · T dịch hết · H ẩn/hiện bản dịch · A dịch ảnh đang thấy (đều kèm Alt+Shift).

## Cấu trúc thư mục

```
mangalens-ai/
├─ README.md                       # tổng quan + cách chạy + giải thích quyền
├─ .gitignore                      # .env, .venv, __pycache__…
├─ docs/
│  ├─ PROGRESS.md                  # file này
│  └─ TEST-CHECKLIST.md            # checklist test thủ công theo phase
├─ backend/                       # FastAPI (xem backend/README.md)
│  ├─ app/                         # __main__.py, main.py, config.py, env.py, security.py, api/ (health, ocr, translate, inpaint, image_body), ocr/ (types, base, decode, paddle_engine, layout), translate/, inpaint/ (opencv_inpaint, bubbles)
│  ├─ scripts/                     # generate_ocr_samples.py, ocr_try.py, generate_inpaint_samples.py, inpaint_try.py, pipeline_try.py, generate_page_samples.py, det_bench.py (so model phát hiện chữ) (OCR → dịch thật qua HTTP)
│  ├─ tests/                       # test_api.py, test_ocr_api.py, test_ocr_engine.py, test_translate.py, test_inpaint.py
│  └─ requirements*.txt, pyproject.toml
├─ test-pages/
│  ├─ hostile-css.html             # trang CSS xấu để test cách ly Shadow DOM
│  ├─ images-basic.html            # 9 case phát hiện ảnh (nhỏ, ẩn, hỏng, lazy, cross-origin tainted/CORS…)
│  ├─ images-dynamic.html          # thêm/xoá/đổi ảnh, burst 10 ảnh, lazy kiểu data-src
│  ├─ webtoon-long.html            # ?count=150|300, ?lazy=0 — webtoon dài để đo hiệu năng
│  ├─ images-pick.html             # chọn ảnh: ảnh trong link, lớp phủ chống lưu, khung cuộn riêng
│  ├─ images-coords.html           # hệ toạ độ: fill, contain, cover, padding+border, none
│  ├─ whole-image.html             # 9.3: 3 trang nhiều bong bóng để thử "Dịch ảnh đang thấy"
│  ├─ serve.py                     # server tĩnh có CORS — `python test-pages/serve.py` (cổng 5500)
│  ├─ generate_assets.py           # sinh assets/*.svg (trang manga JA/KO/ZH, dải webtoon KO tự vẽ, icon, avatar)
│  ├─ assets/                      # ảnh SVG test
│  ├─ ocr-samples/                 # PNG bong bóng JA/KO/ZH + samples.json (đáp án OCR)
│  ├─ inpaint-samples/             # 6 mẫu xoá chữ khó + bản _clean (đáp án) + samples.json
│  ├─ page-samples/                # 3 vùng nhiều bong bóng JA/KO/ZH + samples.json (đáp án thứ tự đọc)
│  └─ fake-backend/health          # file JSON giả lập GET /health
└─ extension/                      # WXT project (srcDir = src)
   ├─ src/
   │  ├─ entrypoints/
   │  │  ├─ background.ts          # đăng ký handler bg:* + phím tắt activate-page
   │  │  ├─ content/               # inject theo yêu cầu (registration: runtime)
   │  │  │  ├─ index.tsx           # createShadowRootUi + handler content:ping/show
   │  │  │  ├─ ContentApp.tsx      # panel góc phải dưới
   │  │  │  ├─ useImageScan.ts     # bật/tắt watchImages theo vòng đời panel
   │  │  │  ├─ useLayoutTick.ts    # render lại khi scroll/resize (cho khung viền)
   │  │  │  ├─ useRegionDrag.ts    # kéo di chuyển / đổi cỡ vùng (Pointer Capture)
   │  │  │  ├─ constants.ts        # CONTENT_UI_TAG, isOwnUi
   │  │  │  ├─ pageImageStats.ts   # trả lời content:getImageStats
   │  │  │  ├─ regionCapture.ts    # gom vùng theo màn hình, cuộn, giấu UI, gửi bg:captureRegions
   │  │  │  ├─ captureActions.ts   # runCapture / captureAllRegions (nút + phím tắt dùng chung)
   │  │  │  ├─ ocrActions.ts       # runOcr / ocrAllRegions (chụp nếu thiếu → bg:ocrImage)
   │  │  │  ├─ useRegionShortcuts.ts # phím tắt trong trang
   │  │  │  └─ components/         # ScanSummary, SelectionControls, ImageHighlights, RegionControls, RegionOverlay, RegionCoordinates, RegionList, RegionItem, CaptureLightbox
   │  │  ├─ pdf-viewer/            # trình xem PDF (pdf.js) + panel ContentApp, cắt vùng từ ảnh trang (D45)
   │  │  ├─ popup/
   │  │  │  ├─ index.html, main.tsx, App.tsx, useBackendHealth.ts, usePageImageStats.ts
   │  │  │  └─ components/        # BackendStatusBadge, PageImagesCard
   │  │  └─ options/               # tab riêng (manifest.open_in_tab)
   │  │     ├─ index.html, main.tsx, App.tsx
   │  │     └─ components/         # SettingsSection, DisplayModeField, BackendUrlField
   │  ├─ background/               # activateTab.ts, healthCheck.ts, captureRegion.ts, backendClient.ts, ocr.ts (+ test, + integration test)
   │  ├─ features/image-detection/ # types.ts, scanImages.ts, imageRegistry.ts, watchImages.ts, trackVisibility.ts, pixelAccess.ts
   │  ├─ features/image-selection/ # pickMode.ts, hitTest.ts, visibleRect.ts
   │  ├─ features/region-selection/ # regionMode.ts, geometry.ts, coordinates.ts, crop.ts, shortcuts.ts (+ *.test.ts)
   │  ├─ stores/                   # Zustand: imageSelection.ts, imageScan.ts, regions.ts, captureJob.ts, ocr.ts (+test); interactionMode.ts
   │  ├─ messaging/                # protocol.ts (hợp đồng), core.ts (send/register)
   │  ├─ components/               # BrandHeader.tsx, settings/StyleSelect.tsx, settings/SourceLangSelect.tsx
   │  ├─ hooks/useStorageItem.ts   # React ↔ WXT storage item
   │  ├─ lib/                      # backendUrl.ts, contentScript.ts, scheduler.ts, dataUrl.ts (+ test)
   │  ├─ storage/settings.ts       # storage items + resetAllSettings
   │  ├─ types/                    # settings.ts, backend.ts (không gọi Chrome API)
   │  └─ assets/styles/            # tokens.css, tailwind.css (trang), content-ui.css (Shadow DOM, px)
   ├─ public/icon/                 # icon mặc định của template (thay ở Phase 10)
   ├─ wxt.config.ts                # srcDir, Tailwind plugin, manifest, commands
   ├─ vitest.config.ts             # unit test (WxtVitest), file *.test.ts trong src/
   ├─ tsconfig.json
   ├─ README.md                    # lệnh + cấu trúc src/
   └─ package.json                 # scripts: dev, build, compile, test, test:watch, check, zip
```

**Quy ước:** import `@/…` → `extension/src/…`. Component dùng ở 1 entrypoint → để cạnh entrypoint; dùng từ 2 nơi trở lên → `src/components`. Thêm message = thêm 1 dòng `ProtocolMap` + đăng ký handler ở đúng context.

## Known issues / ghi chú kỹ thuật

- WXT: `registration: 'runtime'` sẽ thêm `matches` vào `host_permissions` → KHÔNG khai báo `matches` cho content script. `cssInjectionMode: 'ui'` cần web_accessible_resources theo `matches` → dùng `'manual'` + `css` từ `?inline`.
- WXT tự vô hiệu hoá content script cũ khi bản mới khởi động (sự kiện `wxt:content-script-started`) → reload extension rồi kích hoạt lại không cần F5.
- Bản dev (`npm run dev`) có thêm quyền `tabs`, `scripting`, host dev server — do WXT thêm để hot reload; bản `npm run build` mới là manifest thật.
- Tailwind v4 + Shadow DOM: `@property` được `createShadowRootUi` tự tách ra gắn vào document; `rem` xử lý bằng theme px trong `content-ui.css`. Dùng class kích thước mới (text-2xl, rounded-2xl…) trong content UI → thêm biến px tương ứng.
- Chrome chỉ đọc `suggested_key` khi cài lần đầu → phím tắt mới cần gỡ + load lại extension hoặc gán tay ở chrome://extensions/shortcuts.
- Messaging: listener dùng `sendResponse` + `return true`. Handler không khớp → `return false` để context khác trả lời.
- Content script chỉ inject vào frame chính (không iframe) → trang truyện đặt ảnh trong iframe chưa được hỗ trợ (xem lại khi gặp web thật).
- Phase 7: cần `optional_host_permissions` để fetch ảnh gốc (xin quyền lúc runtime).
- Icon extension vẫn là icon mặc định của template.
- Scanner chưa thấy: ảnh nền CSS, `<canvas>` (một số reader chống tải ảnh vẽ bằng canvas), ảnh trong iframe hoặc shadow DOM của trang.
- Ảnh lazy chưa tải bị tính "chưa tải xong" (không phải ảnh truyện) → số thứ tự "Đang thấy #…" chỉ tính trong ảnh đã phát hiện. Nếu cần tổng số trang thật (kể cả chưa tải) → cân nhắc ở Phase 9 (batch / webtoon).
- Chế độ chọn: listener capture của TRANG gắn trên window trước MangaLens vẫn chạy trước (hiếm). Trang có `transform` trên `<body>` có thể làm lệch khung `position: fixed`.
- Lựa chọn ảnh và vùng khoanh lưu trong store của content script → mất khi F5 trang (chưa lưu storage).
- Ở chế độ khoanh vùng, nhấn chuột BÊN TRONG một vùng có sẵn = di chuyển vùng đó (không vẽ được vùng mới chồng lên vùng cũ). Đang kéo mà cuộn trang thì vùng lệch theo quãng cuộn (hiếm).
- Khoanh vùng chưa có con trỏ hình chữ thập (muốn đổi cursor phải sửa CSS của trang — đang tránh).
- Test cross-origin không cần Internet: mở trang bằng `127.0.0.1:5500`, ảnh tải từ `localhost:5500` → khác origin.
- `naturalWidth` là kích thước ĐÃ CHIA theo mật độ srcset (ảnh `2x` 1600px → naturalWidth 800). Phase 7 lấy file gốc phải nhân thêm `bitmap.width / naturalWidth`.
- Chụp vùng chỉ cuộn CỬA SỔ; vùng bị khung cuộn bên trong che một phần → chỉ chụp phần nhìn thấy (`partial`, có cảnh báo). Vùng cao hơn màn hình → chỉ chụp phần trên.
- Ảnh chụp lưu trong bộ nhớ content script (data URL) → mất khi F5; nhiều vùng lớn sẽ tốn RAM (xem lại ở Phase 5 khi có cache IndexedDB).
- OCR mỗi ảnh ~0.3–1.3 s trên CPU (đã tắt oneDNN). Lần đọc ĐẦU của mỗi ngôn ngữ chậm thêm ~2–3 s (nạp model; đo được 3.1 s cho request đầu) → timeout phía extension phải ≥ 15 s. Model mỗi ngôn ngữ chiếm RAM khi đã nạp. OCR chạy tuần tự (1 ảnh mỗi lúc).
- Bản dịch có thể lệch xưng hô giữa các bong bóng (thử thật: "mình" ở bong bóng này, "tao" ở bong bóng khác) — prompt chưa ép nhất quán giữa các mục; xem lại khi thử truyện thật.
- **OCR cả ảnh chậm** (9.3): bước phát hiện chữ PP-OCRv6_medium_det chạy CPU với oneDNN tắt (D24) mất ~3 s ở 640 px, ~7 s ở 960 px. Model mobile đã đo và bị loại (D42, kém chính xác; model 4.8 MB vẫn nằm trong `%USERPROFILE%\.paddlex\official_models\PP-OCRv5_mobile_det`, xoá được). Còn lại: giảm `DET_MAX_SIDE` (nhanh hơn nhưng dễ sót chữ nhỏ), hoặc sửa lỗi oneDNN của Paddle khi có bản mới. Ảnh webtoon dài: mỗi lần chỉ dịch đoạn đang thấy.
- Thứ tự dòng: từ 9.1 backend tự sắp (D39). Chưa xử lý: bong bóng trên trang manga xếp chéo/so le mạnh (chia hàng theo 30 % chồng nhau có thể đặt sai), bong bóng chạm nhau (gom thành 1 khối), chữ dọc + ngang trong cùng bong bóng.
- Ảnh mẫu là chữ in sạch; chưa thử ảnh truyện thật (nền chấm/screentone, font cách điệu, chữ vẽ tay) → bước 4.6.
- **Cổng 8000 trên máy user đang bị một tiến trình `python.exe` khác chiếm** (nghe 0.0.0.0, /health trả 404). Chạy backend bằng `--port 8010` và đổi URL backend trong ⚙ Cài đặt, hoặc tắt chương trình kia.
- Pinch-zoom bằng touchpad (visual viewport) chưa được tính vào device px; browser zoom (Ctrl +/−) đã đúng vì nằm trong devicePixelRatio.
- Console Windows trên máy này dùng bảng mã cp950: script Python in tiếng Việt có dấu ra console sẽ crash → chỉ in ASCII (hoặc đặt `PYTHONIOENCODING=utf-8`).
- Groq key cũ hết hạn ngày 2026-12-02 (Groq trả 401 `expired_api_key` → backend 502 "Tất cả provider đều lỗi"); user đã thay key mới cùng ngày. Vẫn chưa có `GEMINI_API_KEY` dự phòng → Groq lỗi/hết quota là không dịch được. Không đổi sang provider trả phí.
- `D:\StudioCode\.claude\launch.json`: `mangalens-popup-preview` (phục vụ `.output/chrome-mv3`, cổng 4173) và `mangalens-test-pages` (serve.py, cổng 5500, `autoPort: false` vì trang test cần đúng 5500) — chỉ dùng để Claude xem trước.

## Phase 2 — Phát hiện ảnh trên trang

| Bước | Nội dung |
|---|---|
| 2.1 ✅ | Image scanner `src/features/image-detection/` (`scanImages`, `getImageId` bằng WeakMap, ngưỡng `IMAGE_FILTER` minSide 100 / area 40 000 px²); lý do loại: not-loaded / broken / hidden (`checkVisibility`) / too-small; panel hiện số ảnh + nút Quét lại + `console.table`; trang test `test-pages/images-basic.html` + ảnh SVG tự sinh (`generate_assets.py`) |
| 2.2 ✅ | `watchImages` tự quét lại: `MutationObserver` (thêm/xoá `<img>`, đổi `src`/`srcset`), `load`/`error` ở pha capture, `resize`; gộp tín hiệu bằng `lib/scheduler.ts` (debounce 200 ms + maxWait 1000 ms); watcher chạy khi panel mở, dừng khi đóng; lý do loại mới `placeholder` (file gốc < 50 px bị kéo giãn — GIF 1×1 của lazy-load); panel hiện số lần quét + nguyên nhân; trang test `images-dynamic.html` |
| 2.3 ✅ | `imageRegistry.ts` (id ↔ element qua WeakMap + WeakRef); `trackVisibility.ts` dùng IntersectionObserver (không nghe `scroll`) → panel "Đang thấy: #…"; bỏ trường `isInViewport` (chỉ đúng lúc quét); panel hiện thời gian quét last/TB/max; `console.table` giới hạn 50 dòng; trang `webtoon-long.html` (?count, ?lazy) + 4 dải SVG tiếng Hàn. Đo trong preview: quét 300 ảnh TB 5.4 ms, max 8.2 ms (< 1 frame 16 ms) |
| 2.4 ✅ | Store Zustand `imageSelection` (isPicking, hoveredId, selectedIds theo thứ tự, detectedIds); `features/image-selection/pickMode.ts`: hit-test bằng `elementsFromPoint` (xuyên lớp phủ chống lưu), listener capture trên window chặn pointerdown/mousedown/mouseup/click/dragstart khi trúng ảnh, Esc thoát; `peekImageId` (không cấp id cho ảnh chuột lướt qua); `ImageHighlights` + `useLayoutTick` (vẽ lại khi scroll/resize, 1 lần/frame) + `visibleRect.ts` (clip-path theo khung cuộn); panel: nút Chọn ảnh / Dừng, số ảnh đã chọn, Bỏ chọn tất cả; trang test `images-pick.html` |
| 2.5 ✅ | Message `content:getImageStats` (popup → content TRỰC TIẾP qua `tabs.sendMessage`, không qua background) trả `PageImageStats` {panelOpen, detected, skipped, selected, visible, isPicking}; panel đóng → quét 1 lần tại chỗ, visible = null; kết quả quét chuyển từ React state sang store Zustand `stores/imageScan.ts` (đọc được ngoài React); popup: thẻ "Trang hiện tại" (3 ô số + ↻) và nhãn nút kích hoạt đổi theo trạng thái (Kích hoạt / Mở lại panel / Xem panel trên trang) |
| 2.6 ✅ | `features/image-detection/pixelAccess.ts`: `isCrossOriginUrl`, `getPixelAccess` → trường `pixelAccess` trong `DetectedImage`; panel: "N ảnh từ domain khác · M khoá pixel (vẫn dịch được nhờ chụp màn hình)"; console có cột `pixel`; `test-pages/serve.py` (CORS) + case 9 (crossorigin="anonymous") trong `images-basic.html`; print của serve.py chỉ dùng ASCII (console cp950 crash với tiếng Việt) |

### Tổng kết Phase 2

**Kết quả:** khi kích hoạt, MangaLens biết trang có những ảnh truyện nào (lọc icon/avatar/ảnh ẩn/ảnh giữ chỗ), tự cập nhật khi trang thêm/đổi ảnh hoặc lazy-load, biết ảnh nào đang trên màn hình, cho user chọn ảnh bằng chuột (không phá link của trang), báo số liệu lên popup và biết ảnh nào bị khoá pixel. Chưa chụp/OCR/dịch.

**Luồng dữ liệu trong content script:**
```
watchImages (MutationObserver + load/error + resize, debounce 200 / maxWait 1000)
   └─► scanImages() ──► stores/imageScan (result, info, stats)  ──► ScanSummary, content:getImageStats
            │      └──► stores/imageSelection.setDetected(ids)   ──► pickMode, ImageHighlights
            └─► trackVisibility.sync(ids) (IntersectionObserver) ──► imageScan.visibleIds
```

**Số liệu đã đo (preview):** quét 300 ảnh TB 5.4 ms / max 8.2 ms; 20 tín hiệu DOM liên tiếp → 1 lần quét; pixelAccess khớp 4/4 với thử canvas thật.

## Phase 3 — Khoanh vùng trên ảnh

| Bước | Nội dung |
|---|---|
| 3.1 ✅ | `stores/regions.ts` (vùng lưu toạ độ **tương đối 0–1** theo khung ảnh → tự bám ảnh khi cuộn/zoom; draft + commit; prune khi ảnh biến mất); `features/region-selection/regionMode.ts` (pointerdown/move/up ở pha capture, kẹp trong ảnh, < 10 px = click nhầm, chặn `click` sau khi thả, thả chuột ngoài cửa sổ → kết thúc ở pointermove `buttons === 0`, Esc: huỷ draft / thoát); `features/image-selection/hitTest.ts` (tách `findImageAt` dùng chung); `stores/interactionMode.ts` (chọn ảnh ↔ khoanh vùng loại trừ nhau); `RegionOverlay` (khung vàng V1, V2…, draft nét đứt + kích thước) + `RegionControls` trong panel |
| 3.2 ✅ | `features/region-selection/geometry.ts` (hàm thuần `moveRegion`, `resizeRegion` — luôn tính từ vị trí lúc nhấn, kẹp 0–1, chừa tối thiểu 10 px); store: `activeRegionId`, `setActiveRegion`, `updateRegion` (vùng vừa vẽ tự thành vùng đang chỉnh); `useRegionDrag` dùng **Pointer Capture** (`setPointerCapture`) thay vì listener trên window; `RegionOverlay`: ở chế độ khoanh vùng thân vùng `pointer-events: auto` + cursor move, vùng đang chỉnh có 8 điểm nắm + kích thước; ngoài chế độ → `pointer-events: none` (click xuyên xuống trang); clip-path chỉ đặt khi cần cắt (tránh cắt nửa ngoài điểm nắm); nhãn V1 dời lên trên khung |
| 3.3 ✅ | `features/region-selection/coordinates.ts`: `relativeToCss`, `cssToDevice` (× scale, làm tròn ra ngoài, kẹp theo kích thước ảnh chụp), `getRenderedImageBox` (fill/contain/cover/none/scale-down + object-position % / px + border + padding), `cssToNatural`, `readImageLayout`, `mapRegion`; panel hiện bảng toạ độ CSS / Device (×dpr) / Ảnh gốc của vùng đang chỉnh; Vitest (`vitest.config.ts`, 20 test cho geometry + coordinates); trang `images-coords.html` (5 case object-fit/padding). Kiểm chứng trong preview: contain → 0,0 800×1200; cover → 20,326 780×574 khớp tính tay |
| 3.4 ✅ | `background/captureRegion.ts`: `captureVisibleTab(sender.tab.windowId, png)` (thử lại 1 lần khi vượt 2 lần/giây; lỗi quyền → hướng dẫn Alt+Shift+L) → `createImageBitmap` → `planCrop` (`features/region-selection/crop.ts`, tỉ lệ đo từ ảnh chụp) → `OffscreenCanvas.drawImage` → PNG → `lib/dataUrl.ts` (base64 theo khúc 32 KB); content `regionCapture.ts`: cuộn cửa sổ cho vùng lọt màn hình, cắt theo phần ảnh nhìn thấy (`partial` nếu bị che), giấu UI 2 frame rồi chụp; store `captures` (vùng đổi → xoá ảnh cũ) + `isCapturing`; panel: nút "📸 Chụp vùng Vn", ảnh xem trước + kích thước + Tải PNG. Kiểm chứng bằng ảnh chụp giả mã hoá toạ độ ×2: cắt đúng (200,296) 400×320, UI ẩn lúc chụp |
| 3.5 ✅ | Message đổi thành `bg:captureRegions` (rects[] → crops[], `cropToPng` dùng chung); `regionCapture.captureRegionsOnPage`: lặp "cuộn tới vùng đầu còn lại → gom mọi vùng thấy trọn → chụp 1 lần", báo tiến độ, lỗi theo từng vùng, đếm số lần chụp; store: `removeRegion`, `previewRegionId`; panel: `RegionList` (ảnh thu nhỏ, kích thước, ⚠ một phần, 📸 chụp lại, ✕ xoá, click → tới vùng + chọn) thay cho xem trước đơn; `CaptureLightbox` (ảnh lớn, Tải PNG, Esc đóng mà không thoát chế độ); panel có thanh cuộn khi cao hơn màn hình. Kiểm chứng: 3 vùng (2 cùng màn hình + 1 phải cuộn) → **2 lần chụp**, pixel V3 đúng (75, 671) |
| 3.6 ✅ | Phím tắt: `features/region-selection/shortcuts.ts` (hàm thuần `matchShortcut`, 7 test) + `useRegionShortcuts` (Alt+Shift+R bật/tắt khoanh vùng, Alt+Shift+C chụp tất cả, Delete/Backspace xoá vùng đang chỉnh, mũi tên dịch 1 px / Shift 10 px qua `moveRegion`); trạng thái chụp chuyển sang store `stores/captureJob.ts` + `content/captureActions.ts` (nút và phím tắt dùng chung); bảng "⌨ Phím tắt" thu gọn trong panel. Zoom/DPR: được bảo đảm bằng unit test (`cssToDevice`, `planCrop` ×1.25/×2/làm tròn) + đo tỉ lệ từ ảnh chụp (D18); kiểm thử zoom thật để user làm (mục N5, O5, Q). Kiểm chứng phím bấm thật trong preview: R bật, → ×5 = +5 px, Shift+↓ = +10 px (trang không cuộn), C = 1 lần chụp, Delete xoá, R tắt → ↓ cuộn trang bình thường |

### Tổng kết Phase 3

**Kết quả:** khoanh vùng chữ trên ảnh truyện bằng chuột (vẽ, kéo, 8 điểm nắm, mũi tên), vùng bám ảnh khi cuộn/zoom, biết toạ độ ở 3 hệ (CSS / device / ảnh gốc, có object-fit), chụp + cắt vùng bằng `captureVisibleTab` (gom nhiều vùng một lần chụp, UI tự ẩn), danh sách vùng có ảnh thu nhỏ / ảnh lớn / tải PNG, phím tắt. **Đầu ra của Phase 3 = PNG từng vùng** trong `stores/regions.captures` — chính là đầu vào OCR của Phase 4.

**Luồng một vùng:**
```
kéo chuột (regionMode) ─► Region {imageId, x,y,w,h tương đối 0–1}  (stores/regions)
   │  sửa: useRegionDrag (Pointer Capture) + geometry.ts · phím: useRegionShortcuts
   ▼
Chụp (captureActions → regionCapture): cuộn tới vùng → gom vùng cùng màn hình → isCapturing (ẩn UI)
   ▼
bg:captureRegions ─► captureVisibleTab ─► planCrop (tỉ lệ đo từ ảnh) ─► OffscreenCanvas ─► PNG data URL
   ▼
stores/regions.captures[regionId] = {dataUrl, width, height, scale, partial}
```

**Kiểm thử:** 34 unit test (geometry, coordinates, crop, dataUrl, shortcuts); preview dùng ảnh chụp giả mã hoá toạ độ để chứng minh cắt đúng từng pixel.

## Mở rộng 2026-12-03 — ngôn ngữ, bong bóng, PDF

User yêu cầu (sau khi xem bản dịch trên Chrome): chọn ngôn ngữ nguồn → đích; hiển thị khó theo dõi → "dịch và hiển thị đè lên bóng chat"; dịch được file PDF mở trên Chrome.

| Bước | Nội dung |
|---|---|
| E1 ✅ | D43. Backend: `Lang` thêm `en`, `TargetLang`/`TARGET_LANGS` (`translate/types.py`), `TranslateJob.target`, prompt đích khác bằng tiếng Anh (`prompts._system_prompt_other`), API `targetLang` + 422 khi trùng nguồn; 3 test. Extension: `TargetLang`, `targetLangItem`, ô "Dịch sang" trên panel + `TargetLangSelect` ở options (không cho chọn trùng ngôn ngữ truyện), cache/bản dịch theo đích, `freshTranslation(…, targetLang)`; 1 test. OCR tiếng Anh thật: 2 bong bóng tự vẽ 4/4 dòng đúng, 2.7 s. Commit 17b32f2 |
| E2 ✅ | D44. `backend/app/inpaint/bubbles.py` (`find_bubbles`, `inner_rect`), `/inpaint` trả `bubbles`; `tests/test_bubbles.py` 4 test. Thử 3 trang mẫu (OCR → xoá chữ → bong bóng): 10/10 khối tìm được bong bóng, khung nằm trọn trong elip. Extension: `InpaintResult.bubbles` (`readBubbles` lọc dữ liệu), `BlockText.lines`, `bubbleArea` (2 test), overlay dùng khung bong bóng, cỡ chữ 9–30 px. Commit 17145cd |
| E3 ✅ | D45. `features/pdf/pdfUrl.ts` (5 test), `lib/pdfStore.ts`, `background/pdf.ts`, `activateTab` (tab PDF → trình xem; tab trình xem → `content:showViewerPanel`), `entrypoints/pdf-viewer/` (`main.tsx`, `ViewerApp.tsx`, `pdfDocument.ts`, `viewportCapture.ts`), `cropRegions` tách khỏi `captureRegions`, `overrideBackgroundHandler` + `sendToExtensionPages` trong `messaging/core.ts`, nút popup. Extension **99 test** + 1 skip, backend 60 test. Thử bản build ngoài extension (API Chrome giả, PDF 3 trang tạo từ page-samples): mở + vẽ 3 trang, panel hiện và nhận 2 ảnh, "Dịch ảnh đang thấy" cắt vùng 1800×1416 px đúng nội dung trang, phóng to → vẽ lại 2000 px |

## Mở rộng 2026-12-07 — trải nghiệm chờ, thu nhỏ panel

User yêu cầu: "cải thiện trải nghiệm sử dụng khi đợi extension dịch và cho phép thu nhỏ phần panel".

| Bước | Nội dung |
|---|---|
| E4 ✅ | D46. `stores/job.ts` (5 test), `features/progress/progress.ts` (`describeProgress`, `waitHint`, `formatElapsed`, `regionStage`; 9 test), `useJobProgress` (đồng hồ 0,5 s), `JobProgress` ở đầu panel (phần đầu không cuộn): bước Chụp › Đọc chữ › Dịch, "Đọc chữ 2/5…", số giây, thanh tiến trình, lời nhắn khi chờ lâu (OCR > 6 s: nạp model; dịch > 8 s: Groq → Gemini), Huỷ; xong → "✓ Đã dịch 3 vùng (groq) · 6,2 s" (thay các dòng trạng thái cũ trong RegionList). Trên ảnh: vùng đang xử lý có vạch quét + nhãn "Đang đọc chữ… / Đang dịch…" (`RegionOverlay`, CSS `ml-scan`, tắt khi "giảm chuyển động"). `runOcr` gửi xoá chữ ngay sau OCR. Thêm màu `brand-200`, `brand-800` (RegionItem đã dùng `brand-200` mà chưa khai báo) |
| E5 ✅ | D47. `panelMinimizedItem`, `MiniPanel` (vòng tiến trình SVG, kết quả lượt vừa xong hiện 8 s), nút – / Alt+Shift+N (`toggle-panel`, 1 test), mở rộng khi kích hoạt lại. Extension **114 test** + 1 skip. Thử bản build ngoài extension (API Chrome + backend giả có độ trễ, PDF 3 trang): tiến trình chạy đủ 3 bước, nhãn chờ trên ảnh, thu nhỏ → viên thuốc hiện "Dịch 1 vùng · 4,0 s", dịch từ viên thuốc, Huỷ ở 1,5 s → kết quả về muộn bị bỏ, lượt mới chạy được ngay |

## Mở rộng 2026-12-08 — cache OCR, dịch cả ảnh từ file, dịch trước

User chọn "Cache + dịch trước" trong danh sách đề xuất cải tiến.

| Bước | Nội dung |
|---|---|
| E6 ✅ | D48. `lib/ocrCache.ts` + `background/ocr.ts` (cache + gộp request; 2 test). `features/prefetch/fullImage.ts` (`planFullImage`, `pickPrefetchTargets`; 7 test). `content/fullImageActions.ts` (`loadFullImage`, `prepareFullImageRegion`), `background/fetchImage.ts` (`bg:fetchImage`), `optional_host_permissions: ['<all_urls>']`. "🖼 Dịch ảnh đang thấy" dùng vùng cả ảnh từ file khi được. `content/prefetch.ts` + `usePrefetchTriggers` (bật sau lượt dịch xong; xếp lịch khi cuộn / ảnh vào màn hình / quét thấy ảnh mới; dừng khi đóng panel), dòng "⚡ Đã dịch trước N ảnh" dưới tiến trình (`PrefetchStatus`). Cài đặt › Tốc độ: số ảnh dịch trước + nút cho phép / thu hồi quyền đọc ảnh mọi trang (`PrefetchField`). Extension **125 test** + 1 skip. Thử bản build trong trình xem PDF với backend thật (PDF 3 trang tiếng Nhật): dịch trang 1 → vùng 1800×1671 (cả trang, từ file; trước là ảnh chụp 1800×1320); 5 s sau tự dịch trang 2–3 ("Đã dịch trước 2 ảnh"), cuộn tới là có bản dịch; bấm dịch lại trang 2 → 1,2 s, không OCR lại, không thêm vùng. Lần dịch đầu lỗi (Groq 502) → không bật dịch trước (đúng thiết kế) |

## Mở rộng 2026-12-08 (2) — backend trên Hugging Face Space

| Bước | Nội dung |
|---|---|
| E7 ⏸ | D49. Backend: `app/security.py` (`SecuritySettings`, `load_security_settings`, `validate_security_settings`, `token_matches`, middleware kiểm token → 401), `/health` thêm `auth`, `GET /`; `tests/test_security.py` 7 test → backend **69 test**. `deploy/hf-space/`: `Dockerfile` (python 3.12-slim, user 1000, cổng 7860, tải sẵn model ja/ko/en), `README.md` (YAML của Space + bảng secrets), `push.py` (gom `backend/app` + requirements vào thư mục tạm, từ chối nếu có `.env*`, `HfApi.upload_folder`). Extension: `parseBackendUrl` nhận `*.hf.space` (https, không port), `isCloudBackendUrl`, `backendTokenItem`, `backendFetch` gửi `X-MangaLens-Token`, health check báo "cần token", ô "Token backend" ở Cài đặt › Backend (`BackendTokenField`); extension **131 test** + 1 skip. CHƯA: build Docker (máy không có Docker), chưa đẩy lên Space |

**Kết quả đẩy lên Space (2026-12-08):** user đăng nhập `hf` (tài khoản `vika191`), `push.py vika191/mangalens` → `create_repo` lỗi **402 Payment Required**: "hosting Gradio and Docker Spaces on free cpu-basic requires a PRO subscription" (chỉ Space tĩnh còn miễn phí). Chưa tạo Space nào. Các hướng đã nêu cho user: HF PRO (code dùng được ngay), Google Cloud Run (hạn mức miễn phí nhưng cần thẻ + gcloud, phải cho extension nhận `*.run.app`), Cloudflare Tunnel từ máy user (miễn phí, máy phải bật) → user chọn dừng, backend chạy trên máy như cũ. Code token / ô token vô hại khi chạy local (không đặt `MANGALENS_ACCESS_TOKEN` = không đòi token).

**Nếu làm tiếp (E7):** user tạo tài khoản HF → `hf auth login` (token Write) → `backend\.venv\Scripts\python deploy\hf-space\push.py <tài-khoản>/mangalens` → user nhập 3 secrets ở Settings của Space (`MANGALENS_ACCESS_TOKEN`, `GROQ_API_KEY`, `GEMINI_API_KEY`) → mở `https://<tài-khoản>-mangalens.hf.space/health` → nhập URL + token vào Cài đặt › Backend của extension.

**Chưa kiểm chứng (E7):** Docker image chưa build lần nào (PaddleOCR trên Linux slim có thể thiếu thư viện hệ thống); tốc độ OCR trên CPU miễn phí của Space (2 vCPU); timeout xoá chữ 15 s qua mạng; Space ngủ sau 48 giờ không dùng → lần gọi đầu chờ khởi động lại.

**Chưa kiểm chứng (E6):** chưa chạy trong Chrome thật: web truyện thật (CDN có chặn tải ảnh khi thiếu Referer không, `bg:fetchImage` khi đã cho quyền), hộp thoại xin quyền của Chrome, cache OCR khi mở lại PDF / F5 (bản thử ngoài extension đi thẳng backend, không qua background); quota Groq khi dịch trước nhiều ảnh. Dải webtoon dài vẫn dịch từng đoạn như cũ (chưa chia dải để dịch trước).

**Chưa kiểm chứng (E4–E5):** chưa chạy trong Chrome thật trên web truyện (chụp bằng `captureVisibleTab` giấu UI 2 frame mỗi lần chụp → viên thuốc chớp nhẹ lúc chụp); thời gian chờ thật với backend.

**Chưa kiểm chứng (E1–E3):** chưa chạy trong Chrome thật (cài extension): chuyển tab PDF → trình xem (fetch của background nhờ activeTab, file:// cần bật "Allow access to file URLs"), content script trên trình xem PDF của Chrome, Alt+Shift+L trên tab trình xem; chưa dịch thật với đích khác `vi`; khung bong bóng mới chỉ thử trên ảnh tự vẽ; PDF lớn (hàng trăm trang) chưa đo bộ nhớ.

## Phase 9 — Vùng nhiều bong bóng, dịch cả ảnh, OCR chữ khó

Kế hoạch (Claude đề xuất 2026-12-02 khi user bảo "Bắt đầu Phase 9"):

| Bước | Nội dung |
|---|---|
| 9.1 ✅ | Backend `app/ocr/layout.py` (`arrange`, `blocks_text`, `is_junk` — D39): bỏ dòng rác (không chữ/số + độ tin cậy < 0.8, vd. nét gạch tranh đọc thành `\\`), gom khối bằng union-find (cùng hướng, khung nới 0.8 × cỡ chữ chạm nhau), thứ tự trong khối (dọc: cột phải trước; ngang: trên xuống), thứ tự khối (chia hàng theo chồng ≥ 30 % chiều cao; ja phải→trái, ko/zh trái→phải); `POST /ocr` trả `lines` đã sắp + `blocks[{box, lines, vertical}]`, `text` = khối cách nhau dòng trống; `scripts/generate_page_samples.py` → `test-pages/page-samples/` (ja_page 4 bong bóng dọc, ko_webtoon 3 bong bóng so le, zh_panels 2 khung + 1). PaddleOCR thô trả ja_page sai thứ tự (cột trái trước, bong bóng lộn xộn) + 1 dòng rác; sau `arrange` đúng **3/3**. Extension: `OcrBlock`, `OcrResult.blocks?` (tuỳ chọn cho backend cũ), `isOcrResult` kiểm chỉ số dòng. Backend **53 test**, extension **79 test** + 1 skip; test tích hợp OCR với backend thật đạt |
| 9.2 ✅ | `features/translation-overlay/blocks.ts` (`splitParagraphs`, `expandItems`, `collapseResults`, `blockTexts` — D40; 6 test); `translateActions`: gửi `expandItems(items)`, gộp lại bằng `collapseResults` (provider "cache" khi mọi đoạn từ cache); `background/translate.ts` chia lô `MAX_ITEMS_PER_REQUEST` = 40, lô sau mang 5 câu gốc cuối lô trước làm ngữ cảnh, lưu cache sau mỗi lô (1 test); `TranslationOverlay` inImage: `blockTexts` khớp → mỗi đoạn một khung (khung dòng của khối + 15 % lề + nới ngang), không khớp / ảnh chụp một phần → cả vùng như 7.1; popup giữ dòng trống giữa các bong bóng (`whitespace-pre-line`); `scripts/pipeline_try.py --pages`. Extension **85 test** + 1 skip. Chạy thật (Groq, manga): ja_page 4/4, ko_webtoon 3/3, zh_panels 3/3 bong bóng ra đúng câu. CHƯA thử trên Chrome thật |
| 9.3 ✅ | `features/region-selection/wholeImage.ts` (`visiblePartAsRegion`, `isSameRect`; 4 test); `stores/regions.addRegion`; `content/imageActions.ts` `translateVisibleImages()` (ảnh đang chọn nếu có ảnh nào đang hiện, không thì mọi ảnh truyện đang hiện ≥ 100×100 px; mỗi ảnh một vùng = phần nhìn thấy, xếp trên→dưới, trái→phải; vùng gần trùng (≤ 1 %) thì dùng lại; rồi `runTranslate`); nút "🖼 Dịch ảnh đang thấy" đầu mục khoanh vùng + phím **Alt+Shift+A** (1 test; tránh Alt+Shift+I của Chrome); backend `DET_MAX_SIDE = 960` (`text_det_limit_type="max"`) — 5 ảnh OCR mẫu vẫn 100 %; extension `OCR_TIMEOUT_MS` 20 → 60 s; trang thử `test-pages/whole-image.html` (3 trang mẫu nhiều bong bóng). Extension **90 test** + 1 skip, backend 53 test. Đo OCR cả ảnh (CPU máy dev): 560×520 ≈ 4.4 s, 1120×1040 ≈ 8 s, 2240×2080 ≈ 18 s (trước khi giới hạn: 43 s) — bước PHÁT HIỆN chữ chiếm phần lớn (nhận dạng ≈ 0.2 s/dòng). CHƯA thử trên Chrome thật |
| 9.4 | OCR chữ khó: chữ trên screentone / chữ viền trắng (PaddleOCR đọc 0 dòng ở mẫu `screentone`), dấu "——" bị bỏ; thử tiền xử lý, đánh giá manga-ocr (D2; cần PyTorch ~1 GB — hỏi user trước khi cài) |
| 9.5 | Batch / webtoon: dịch lần lượt mọi ảnh đang thấy, tiếp tục khi cuộn |

## Phase 8 — Xoá chữ gốc + inpainting

| Bước | Nội dung |
|---|---|
| 8.1 ✅ | Backend `app/inpaint/opencv_inpaint.py` (`build_text_mask`, `inpaint_text` — D36); `app/api/inpaint.py` (`POST /inpaint`, `parse_boxes`, tối đa 200 khung — D37); `app/api/image_body.py` (đọc body ảnh dùng chung với /ocr: 415/413/400); `scripts/inpaint_try.py` (PaddleOCR → inpaint → ảnh so sánh gốc│mask│kết quả); `tests/test_inpaint.py` 10 test → backend **41 test**. Thử thật: 5/5 ảnh mẫu sạch chữ, 1–5 ms/ảnh; server cổng 8010: /inpaint 200, 8 ms |
| 8.3 ✅ | `scripts/generate_inpaint_samples.py` → `test-pages/inpaint-samples/` (6 mẫu tự vẽ, mỗi mẫu có bản `_clean`: tight_bubble, gradient, screentone, dark_box, hatching, pastel); `inpaint_try.py --hard` chấm `residual` = pixel lệch bản sạch > 40 sau ÷ trước khi xoá (OCR 0 dòng → dùng khung đáp án); mask mới D38 (`_ink_strokes`, `_is_noisy`, `find_period`, `_periodic_fill`); 4 test mới → backend **45 test**. Điểm: tight_bubble 12.6 %, gradient 0, screentone 0 (khung đáp án), dark_box 14.4 % (do OCR bỏ sót "——"), hatching 29.5 % (nét gạch bị ngắt quanh chữ), pastel 0 → TB **9.4 %** (trước 48 %). Thời gian: 2–9 ms/vùng thường, screentone 53 ms, khung tone rất lớn 750×100 px ~270 ms |
| 8.2 ✅ | Protocol `bg:inpaint` + `background/inpaint.ts` (timeout 15 s, 404 → "backend chưa có API xoá chữ"; `readDetail` chuyển sang `backendClient.ts`); `stores/inpaint.ts` (`results/errors/pending` gắn `capturedAt`, `freshInpaint`, `needsInpaint`); `content/inpaintActions.ts` (hàng đợi tuần tự `requestInpaint`); `TranslationOverlay`: ở inImage tự gửi vùng đang hiện đi xoá chữ, có kết quả → `<img>` ảnh đã xoá chữ đè đúng vùng + chữ dịch nền trong suốt, màu chữ/viền theo `textColorsFor(background)`; chờ/lỗi/partial → nền trắng như 7.1; `InpaintControls` trên panel (ô bật/tắt `inpaintText`, "Đang xoá chữ N vùng…", lỗi). Extension **79 test** + 1 skip. CHƯA thử trên Chrome thật |

**Giới hạn hiện tại:** viền bong bóng nằm HẲN trong khung OCR (chữ đè lên viền) vẫn bị xoá đoạn đó; nét tranh đậm như chữ (đen) trong khung vẫn bị coi là chữ; nét tranh bị ngắt quanh chữ được Telea vá mờ (không nối lại nét); nền lốm đốm KHÔNG lặp đều (tranh chi tiết, tone gradient) → vá cả khung bằng Telea (nhoè); chữ trên screentone thường không được PaddleOCR đọc → không có khung để xoá (Phase 9); chữ dịch có thể tràn ra ngoài bong bóng; ảnh "một phần" vẫn che nền trắng. Mọi số đo là trên ảnh TỰ VẼ — chưa đo ảnh truyện thật.

## Phase 7 — Hiển thị bản dịch trên trang

| Bước | Nội dung |
|---|---|
| 7.1 ✅ | `features/translation-overlay/layout.ts` (hàm thuần: `textAreaInRegion`, `widenBox`, `wrapText`, `fitText`; 7 test); `entrypoints/content/useShownTranslations.ts` (vùng có OCR + bản dịch còn hiệu lực); `components/TranslationOverlay.tsx` (popup: khung tối dưới/trên vùng; inImage: nền trắng che chữ gốc, cắt theo phần ảnh nhìn thấy, viền đỏ nhạt nếu tràn ở cỡ 8 px); `RegionOverlay` ẩn khung vàng của vùng đã dịch (hiện lại khi khoanh vùng); store `overlayVisible` + ô "Hiện bản dịch trên trang" + chọn Popup/Trong ảnh ngay trên panel; phím Alt+Shift+H; options mở khoá "Trong ảnh". Extension **68 test** + 1 skip. CHƯA thử trên Chrome thật |

**Giới hạn hiện tại:** chỉ che bằng nền trắng (bong bóng nền màu/ảnh sẽ lộ khung trắng) → Phase 8 xoá chữ + inpainting; ảnh chụp "một phần" (partial) thì che cả vùng vì toạ độ dòng OCR không khớp; vùng đổi kích thước → ảnh chụp/OCR/bản dịch cũ mất hiệu lực, phải dịch lại.

## Phase 6 — Panel dịch

| Bước | Nội dung |
|---|---|
| 6.1 ✅ | `stores/translation.ts` (results/edits/status, `freshTranslation` — D34); `entrypoints/content/translateActions.ts` (`runTranslate(ids, {force})`: tự OCR vùng thiếu chữ → gửi `bg:translate` theo thứ tự vùng + ngữ cảnh; `translateAllRegions`); `lib/clipboard.ts` (navigator.clipboard → fallback execCommand); `RegionItem` thêm 🌐 + khối bản dịch (sửa tay, ↺ bản máy dịch, ↻ dịch lại bỏ cache, 📋 copy, nguồn groq/gemini/cache); `RegionList` thêm "🌐 Dịch hết" + trạng thái/lỗi; phím Alt+Shift+T. Extension **60 test** + 1 skip. CHƯA thử trên Chrome thật (user bỏ qua kiểm thử) |

**Luồng:** khoanh vùng → 🌐 → (chụp + OCR nếu thiếu) → bg:translate → cache / backend POST /translate → Groq → Gemini → panel.

## Phase 5 — Dịch AI

| Bước | Nội dung |
|---|---|
| 5.3 ✅ | Protocol `bg:translate` (`TranslateRequest{lang, style, items, context?, force?}` → `{items[{id, translation, fromCache}], provider, model, elapsedMs}`); `background/translate.ts` (tra cache → gửi phần thiếu 1 lần → lưu cache; timeout 60 s; 503/404/mất kết nối → câu tiếng Việt); `lib/translationCache.ts` (D32), `lib/glossary.ts` (D33); setting `local:glossary` + `GlossaryField` (mục "Từ điển" trong options); 8 test mới |
| 5.1–5.2 ✅ | `backend/app/env.py` (đọc `.env`), `.env.example`; `app/translate/` (`types.py`, `prompts.py` — 5 phong cách, quy tắc xưng hô, từ điển bắt buộc, context_before, JSON id; `providers.py` — Groq/Gemini qua urllib, `ProviderError(retryable)`; `service.py` — `Translator` chuỗi provider + `parse_translations` chịu được ```json``` và chữ thừa); `app/api/translate.py` (validation: ≤ 50 mục, ≤ 2000 ký tự/mục, mục rỗng không gửi AI); `/health` thêm `translators`; `truststore` kích hoạt trong main.py; 12 test mới (provider giả) → backend **31 test**. CHƯA gọi LLM thật (chưa có key trong `backend/.env`) |

## Phase 4 — OCR

| Bước | Nội dung |
|---|---|
| 4.1 ✅ | `backend/`: venv Python 3.12 (máy đã có sẵn 3.12.10), FastAPI app factory `create_app()`, `GET /health` → `{status, service, version, ocr}`, `python -m app [--port]`; `app/security.py` (header bắt buộc + TrustedHost, không CORS — D22); 8 test pytest; extension: `background/backendClient.ts` (`backendFetch` gắn header), `healthCheck` kiểm `service` (D23) + 4 test Vitest (38 tổng), popup hiện version backend; fake-backend/health thêm `service`. Kiểm chứng server thật cổng 8010: /health 200, thiếu header 403, Host evil.com 400, /docs 200, trang lạ fetch bị chặn |
| 4.2 ✅ | `app/ocr/` (`types.py`: `OcrLine{text, score, box}`, `OcrResult`; `paddle_engine.py`: `PaddleOcrEngine.recognize(image, lang)` với lang ja/ko/zh → japan/korean/ch); `scripts/generate_ocr_samples.py` (5 bong bóng Pillow: JA ngang/dọc/nhỏ 14 px, KO, ZH + `samples.json` đáp án) → `test-pages/ocr-samples/`; `scripts/ocr_try.py` (1 ảnh hoặc `--samples`, `--upscale`, chấm % ký tự bằng Levenshtein + chuẩn hoá NFKC, 〜≡～); `/health` báo `ocr: installed`; `tests/test_ocr_engine.py` (bỏ qua nếu chưa có model). **Kết quả: 5/5 ảnh 100%, kể cả chữ dọc JA đúng thứ tự cột phải→trái; ~0.85 s/ảnh JA/ZH, ~1.3 s KO, 0.28 s ảnh nhỏ (CPU)** |
| 4.3 ✅ | `app/api/ocr.py` (`POST /ocr`, D26; header `X-MangaLens-Client` khai báo lại để Swagger /docs gửi được; `openapi_extra` cho /docs hiện nút chọn file); `app/ocr/base.py` (`OcrEngine` Protocol), `app/ocr/decode.py` (cv2.imdecode, giới hạn 4096 px); `create_app(ocr_engine=…)` (D27); `tests/test_ocr_api.py` 9 test (8 engine giả + 1 PaddleOCR thật) → backend **19 test**. Server thật (curl): JA dọc 0.88–0.94 s, KO 1.27–1.34 s, ZH 0.87–0.92 s; **request đầu tiên sau khi bật server 3.1 s** (nạp model); /health trả 200 sau 6 ms trong lúc đang OCR |
| 4.4 ✅ | Protocol: `SourceLang`, `OcrLine`, `OcrResult`, `bg:ocrImage`; `background/ocr.ts` (data URL → Blob → POST /ocr qua `backendFetch`, timeout 20 s, lỗi: chưa chạy / timeout / 404 cổng khác / 403 / `detail` của FastAPI / sai định dạng); `stores/ocr.ts` + `freshOcr` (D29); `content/ocrActions.ts` (`runOcr`: chụp vùng chưa có ảnh → OCR tuần tự → lưu kết quả/lỗi; `ocrAllRegions`); setting `sourceLang` + `SourceLangSelect` trong mục "Truyện" của options. Test: 7 unit test `ocr.test.ts` (fetch giả), 3 test `freshOcr`, 1 test tích hợp `ocr.integration.test.ts` với backend thật (bỏ qua nếu không có `MANGALENS_BACKEND_URL`) → **48 test + 1 tích hợp**; đã chạy tích hợp với backend 8010: JA dọc + KO đúng. UI dùng OCR làm ở 4.5 |
| 4.5 ✅ | `RegionItem.tsx` (tách từ RegionList): nút 🔤 từng vùng, chữ OCR trong textarea sửa được (`stores/ocr.edits`, "↺ bản gốc OCR"), huy hiệu độ tin cậy trung bình (xanh ≥ 90 %, vàng ≥ 70 %, đỏ), số dòng + ms, lỗi OCR; RegionList: "📸 Chụp hết", "🔤 Đọc chữ hết" + tiến độ, chọn ngôn ngữ truyện ngay trong panel; phím Alt+Shift+O; panel rộng 320 px. 49 test |
| 4.6 ⏭ | Bỏ qua theo yêu cầu user (2026-12-02). Chưa đo OCR trên ảnh truyện thật |

### Tổng kết Phase 4

**Kết quả:** backend Python (FastAPI, chỉ nghe 127.0.0.1, chặn trang web lạ) + PaddleOCR 3.7 đọc chữ Nhật (cả chữ dọc), Hàn, Trung; extension gửi ảnh vùng qua `bg:ocrImage` → `POST /ocr`, panel hiện chữ + độ tin cậy, sửa tay được. **Đầu ra Phase 4 = chữ của từng vùng** (`stores/ocr`: `edits[id] ?? results[id].result.text`) — đầu vào dịch ở Phase 5.

**Luồng:** khoanh vùng → 🔤 → (chụp nếu thiếu) → bg:ocrImage → backend POST /ocr → PaddleOCR → lines → panel (sửa tay) → (Phase 5) dịch.

## Tiếp tục trong cuộc hội thoại mới

Dán đoạn sau (kèm toàn bộ file này) cho Claude:

> Tôi đang làm dự án MangaLens AI (Chrome extension dịch manga/manhwa/manhua sang tiếng Việt) theo chế độ mentor từng bước, trả lời tiếng Việt, giữ thuật ngữ tiếng Anh. Dự án ở `D:\StudioCode\mangalens-ai`. Hãy đọc `docs/PROGRESS.md` (nguồn sự thật: trạng thái, quyết định D1–D49, từng bước đã làm) và đọc code để xác nhận trạng thái, rồi làm bước tiếp theo ghi trong file.
>
> Cách làm việc hiện tại: bạn được tự duyệt và commit từng bước (Conventional Commits) khi `npm run check` (extension) và `pytest` (backend, nếu có sửa) đều đạt; bỏ qua checklist kiểm thử thủ công nhưng vẫn liệt kê phần chưa kiểm được. Chỉ dùng LLM miễn phí (Groq → Gemini), không bao giờ tự dùng DeepSeek. API key chỉ nằm trong `backend/.env` (git bỏ qua) — trước khi commit phải kiểm tra không có key trong diff, không dùng `git commit -a`. Backend chạy cổng 8000 mặc định (`cd backend; .venv\Scripts\python -m app --port 8000`); từ 2026-12-03 cổng 8000 đã trống (trước đó bị process khác chiếm nên dùng 8010).
