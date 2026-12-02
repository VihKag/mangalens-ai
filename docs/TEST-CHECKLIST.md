# MangaLens AI — Checklist test thủ công (regression)

> Chạy lại toàn bộ checklist này **trước mỗi commit lớn / cuối mỗi phase**.
> Mỗi phase mới sẽ thêm một mục vào cuối file. Đánh `[x]` khi đạt, ghi chú khi lỗi.

## Chuẩn bị

1. Build bản thật:
   ```powershell
   cd D:\StudioCode\mangalens-ai\extension
   npm run check
   ```
   Kết quả: `tsc` không báo lỗi, `Tests … passed` (từ 3.3), build `✔ Finished`.
2. `chrome://extensions` → Remove MangaLens AI (nếu có) → **Load unpacked** → `extension\.output\chrome-mv3`.
3. Terminal A — trang test (server có CORS, từ Phase 2.6):
   ```powershell
   python D:\StudioCode\mangalens-ai\test-pages\serve.py
   ```
4. Terminal B — backend THẬT (từ Phase 4.1; cổng 8000 bận thì dùng `--port 8010` và sửa URL backend trong ⚙ Cài đặt):
   ```powershell
   cd D:\StudioCode\mangalens-ai\backend
   .venv\Scripts\python -m app
   ```
   (Backend giả cũ vẫn dùng được: `python -m http.server 8000 --bind 127.0.0.1 -d D:\StudioCode\mangalens-ai\test-pages\fake-backend`)

---

## Phase 1 — Khung extension

### A. Cài đặt & quyền
- [ ] A1. Load unpacked không có lỗi đỏ; thẻ extension tên **MangaLens AI**, version **0.1.0**.
- [ ] A2. Details → Permissions: không có cảnh báo "đọc lịch sử" hay "mọi trang web"; không còn google.com.
- [ ] A3. `chrome://extensions/shortcuts`: Alt+Shift+M (Mở MangaLens AI), Alt+Shift+L (Kích hoạt…).
- [ ] A4. Link **service worker** → Console có `[MangaLens] background ready`, không có lỗi đỏ.

### B. Popup
- [ ] B1. Bấm icon → popup: header ML + v0.1.0, khung Backend, dropdown phong cách, nút tím "Kích hoạt trên trang này", nút ⚙ Cài đặt.
- [ ] B2. Alt+Shift+M cũng mở popup.
- [ ] B3. Đổi phong cách → đóng/mở lại popup → giữ nguyên.
- [ ] B4. Backend giả **tắt** → chấm đỏ "Không kết nối được" + lý do + URL.
- [ ] B5. Backend giả **bật** → bấm ↻ → chấm xanh "Đã kết nối" + `… ms`.

### C. Options page
- [ ] C1. ⚙ Cài đặt → mở tab "Cài đặt — MangaLens AI", popup tự đóng.
- [ ] C2. 3 thẻ: Bản dịch / Hiển thị (Trong ảnh bị khoá "sắp có") / Backend.
- [ ] C3. URL `http://localhost:8000` → lỗi đỏ gợi ý 127.0.0.1; `http://127.0.0.1:9000/` → lưu thành `http://127.0.0.1:9000`, "Đã lưu ✓".
- [ ] C4. Đổi URL sang `:9000` → popup báo offline với URL `:9000`; đổi lại `:8000` → online.
- [ ] C5. Tab `chrome-extension://<ID>/popup.html` cạnh tab options: đổi phong cách ở options → tab popup tự đổi.
- [ ] C6. "Khôi phục mặc định" → cả 3 setting về mặc định.

### D. Content script & Shadow DOM
Mở `http://127.0.0.1:5500/hostile-css.html`.
- [ ] D1. Popup → "Kích hoạt trên trang này" → popup đóng, panel góc phải dưới.
- [ ] D2. Panel không bị CSS trang ảnh hưởng: chữ xám không chân, không viền xanh, có bóng đổ, kích thước bình thường.
- [ ] D3. Kích hoạt lần 2 → vẫn **1** panel (F12 → Elements: chỉ một `<mangalens-ui>`).
- [ ] D4. ✕ → panel biến mất; kích hoạt lại → panel hiện lại.
- [ ] D5. Đổi phong cách trong options → panel cập nhật ngay.
- [ ] D6. F5 trang → panel mất; **Alt+Shift+L** → panel hiện (không mở popup).
- [ ] D7. Trên một trang thật (vd. wikipedia.org) → kích hoạt được, panel hiển thị đúng.

### E. Lỗi & trường hợp biên
- [ ] E1. Trên `chrome://extensions` → popup "Kích hoạt" → thông báo lỗi tiếng Việt (trang hệ thống).
- [ ] E2. Trên Chrome Web Store → Alt+Shift+L → icon có badge đỏ "!", tooltip ghi lý do. Sang trang thường kích hoạt thành công → badge biến mất ở tab đó.
- [ ] E3. Trang test đang có panel → `chrome://extensions` bấm ⟳ reload extension → quay lại trang test (KHÔNG F5) → Alt+Shift+L → panel cũ được thay bằng panel mới, vẫn chỉ **1** `<mangalens-ui>`.
- [ ] E4. Để Chrome rảnh > 1 phút (service worker tự tắt, link hiện "Inactive") → mở popup → trạng thái backend vẫn kiểm tra được; Alt+Shift+L vẫn hoạt động.

---

## Phase 2 — Phát hiện ảnh

Mở `http://127.0.0.1:5500/images-basic.html` (đúng **127.0.0.1**, không dùng localhost), KHÔNG cuộn.

### F. Image scanner (2.1)
- [ ] F1. Alt+Shift+L → panel: **4 ảnh truyện**, "Bỏ qua 5 (2 quá nhỏ, 1 bị ẩn, 1 lỗi tải, 1 chưa tải xong)", "2 ảnh từ domain khác · 1 khoá pixel". (Dùng `python -m http.server` thay serve.py → 3 ảnh, case 9 "lỗi tải".)
- [ ] F2. F12 → Console → mở nhóm `[MangaLens] Quét ảnh…`: bảng có img-? với page-ja scale **2**, page-ko scale **1**, page-zh `cross_origin: true`.
- [ ] F3. Cuộn xuống cuối trang (tới Case 8) → panel **tự** cập nhật (từ 2.2) thành **5 ảnh truyện**, bỏ qua 4 (không còn "chưa tải xong"); page-small scale **0.5**.
- [ ] F4. Bấm "Quét lại" nhiều lần → id của cùng một ảnh không đổi (vd. page-ja luôn là cùng img-N).
- [ ] F5. Trên một trang thật nhiều ảnh → panel đếm được ảnh lớn, bỏ qua icon/avatar; thời gian quét < 50 ms.

### G. Tự quét lại (2.2)
Mở `http://127.0.0.1:5500/images-dynamic.html`, KHÔNG cuộn, Alt+Shift+L.
- [ ] G1. Panel: **2 ảnh truyện**, "Bỏ qua 3 (3 ảnh giữ chỗ)", "lần quét #1 · do mở panel".
- [ ] G2. "+ Thêm 1 trang" → < 1 giây sau panel thành **3**, lần quét tăng 1, lý do "trang thêm/đổi ảnh, ảnh tải xong".
- [ ] G3. "− Xoá trang cuối" → về **2**.
- [ ] G4. "⇄ Đổi src trang đầu" → vẫn 2, lần quét tăng 1 (Console: src trang đầu đổi sang page-zh).
- [ ] G5. "⚡ Thêm 10 trang" → panel thành **12**, nhưng số lần quét chỉ tăng **1–3** (không phải 10–20).
- [ ] G6. Cuộn xuống cuối trang → 3 ảnh lazy hiện ra → panel tự thành **15**, "Bỏ qua 0".
- [ ] G7. Kéo đổi kích thước cửa sổ Chrome → lần quét tăng, lý do "đổi kích thước cửa sổ".
- [ ] G8. Bấm ✕ đóng panel → bấm "+ Thêm 1 trang" vài lần → Console KHÔNG có dòng `[MangaLens] Quét ảnh` mới.

### H. Webtoon dài & hiệu năng (2.3)
- [ ] H1. Mở `http://127.0.0.1:5500/webtoon-long.html?count=300&lazy=0`, đợi tải xong, Alt+Shift+L → **300 ảnh truyện**; dòng "Quét … ms (TB … · max …)": max **< 16 ms**.
- [ ] H2. Cuộn chậm → dòng "Đang thấy: #…" đổi theo ngay (không cần chờ quét lại, số lần quét KHÔNG tăng khi chỉ cuộn).
- [ ] H3. FPS khi cuộn: F12 → Ctrl+Shift+P → gõ "Show frame rendering stats" → cuộn nhanh liên tục: FPS gần như nhau khi panel mở và khi panel đóng.
- [ ] H4. Mở `…/webtoon-long.html?count=300` (lazy), Alt+Shift+L ở đầu trang → chỉ vài ảnh được phát hiện, phần lớn "chưa tải xong". Cuộn xuống từ từ → số ảnh tăng dần, số lần quét tăng ≤ ~1 lần/giây khi cuộn liên tục.
- [ ] H5. Hết trang test: chạy lại G1 và F1 → kết quả không đổi so với trước.

### I. Chọn ảnh (2.4)
Mở `http://127.0.0.1:5500/images-pick.html`, Alt+Shift+L. Thanh đen trên cùng hiện sự kiện mà TRANG nhận được.
- [ ] I1. Chưa bấm "Chọn ảnh": rê chuột lên ảnh → KHÔNG có viền.
- [ ] I2. Bấm "Chọn ảnh" → nút thành "Dừng chọn ảnh (Esc)". Rê lên Case A → viền nét đứt tím + nhãn "Click để chọn" (font không chân).
- [ ] I3. Click Case A → viền liền + số **1**, "Đã chọn: 1 ảnh"; thanh đen vẫn "(chưa có)" (trang không nhận click).
- [ ] I4. Click Case B → số **2**, URL KHÔNG đổi thành `#next`.
- [ ] I5. Click Case C (có lớp phủ trong suốt) → số **3**.
- [ ] I6. Click lại Case A → bỏ chọn; các số còn lại đánh lại 1, 2.
- [ ] I7. Chọn ảnh trong Case D, cuộn KHUNG xám → viền chạy theo ảnh và không tràn ra ngoài khung.
- [ ] I8. Cuộn cả trang → viền các ảnh đã chọn bám đúng ảnh.
- [ ] I9. Nhấn **Esc** → thoát chế độ chọn, viền đã chọn vẫn còn; click Case B → URL thành `#next` (trang hoạt động lại bình thường).
- [ ] I10. "Bỏ chọn tất cả" → hết viền, "Đã chọn: 0 ảnh". Đóng panel ✕ khi đang chọn → click ảnh hoạt động bình thường.
- [ ] I11. Trên `images-dynamic.html`: chọn 1 ảnh vừa thêm rồi "− Xoá trang cuối" → ảnh đó tự bị bỏ chọn.

### J. Popup hiển thị số ảnh (2.5)
- [ ] J1. Mở `http://127.0.0.1:5500/images-basic.html` (F5 trước), mở popup → thẻ "Trang hiện tại": "MangaLens chưa chạy trên trang này…", nút "Kích hoạt trên trang này".
- [ ] J2. Kích hoạt (Alt+Shift+L), mở lại popup → 3 ô: **4** ảnh truyện · **0** đã chọn · "đang thấy" là một số; dòng dưới "Panel đang mở · bỏ qua 5 ảnh"; nút thành "Xem panel trên trang".
- [ ] J3. Bật "Chọn ảnh" trên panel, chọn 2 ảnh, mở popup → **2** đã chọn, "đang ở chế độ chọn ảnh". (Mở popup sẽ làm trang mất focus — bình thường.)
- [ ] J4. Đóng panel ✕, mở popup → "Panel đang đóng · số liệu vừa quét lại", "đang thấy" = **—**, đã chọn vẫn **2**; nút thành "Mở lại panel" → bấm → panel hiện lại.
- [ ] J5. Trên `chrome://extensions` mở popup → "MangaLens chưa chạy trên trang này".

### K. Ảnh cross-origin (2.6)
- [ ] K1. Chạy `python D:\StudioCode\mangalens-ai\test-pages\serve.py` → dòng `Serving … (CORS: *)`, không lỗi Unicode.
- [ ] K2. `images-basic.html`: Case 9 hiện ảnh (không vỡ). Panel: "2 ảnh từ domain khác · 1 khoá pixel (vẫn dịch được nhờ chụp màn hình)".
- [ ] K3. Console → bảng quét có cột `pixel`: page-zh (case 5) = **tainted**, page-ko?cors=1 (case 9) = **readable**, ảnh cùng origin = readable.
- [ ] K4. (Tuỳ chọn, để hiểu "tainted") Console của trang, gõ:
  `c=document.createElement('canvas');x=c.getContext('2d');x.drawImage(document.querySelector('img[alt="page zh"]'),0,0);x.getImageData(0,0,1,1)` → lỗi **SecurityError**; đổi `page zh` thành `page ko cors` → không lỗi.

---

## Phase 3 — Khoanh vùng

### L. Kéo chuột khoanh vùng (3.1)
Mở `http://127.0.0.1:5500/images-pick.html`, Alt+Shift+L.
- [ ] L1. Bấm "Khoanh vùng cần dịch" (nút vàng) → nút thành "Dừng khoanh vùng (Esc)" + dòng hướng dẫn.
- [ ] L2. Nhấn giữ trên Case A, kéo chéo → khung nét đứt vàng chạy theo chuột, góc dưới hiện kích thước (vd. `180×120`). Thả → khung liền + nhãn **V1**, "Vùng đã khoanh: 1". Chữ trên trang KHÔNG bị bôi đen.
- [ ] L3. Khoanh trên Case B (ảnh trong link) → **V2**, URL KHÔNG đổi `#next`, thanh đen vẫn "(chưa có)".
- [ ] L4. Khoanh trên Case C (lớp phủ trong suốt) → **V3**.
- [ ] L5. Kéo từ trong ảnh ra hẳn ngoài mép ảnh → vùng bị kẹp đúng ở mép ảnh.
- [ ] L6. Click 1 lần (không kéo) trên ảnh → không tạo vùng, không chuyển trang.
- [ ] L7. Đang kéo dở nhấn **Esc** → khung nét đứt biến mất, chưa thoát chế độ. Nhấn Esc lần nữa → thoát chế độ, các vùng V1–V3 vẫn còn.
- [ ] L8. Cuộn trang / cuộn khung Case D / đổi cỡ cửa sổ → các vùng bám đúng chỗ trên ảnh.
- [ ] L9. Đang khoanh vùng bấm "Chọn ảnh" → chế độ khoanh vùng tự tắt (và ngược lại).
- [ ] L10. "Xoá hết vùng" → hết khung, "Vùng đã khoanh: 0". Đóng panel ✕ khi đang khoanh → click ảnh hoạt động bình thường.
- [ ] L11. Trên `images-dynamic.html`: khoanh vùng trên trang vừa thêm rồi "− Xoá trang cuối" → vùng đó tự mất.

### M. Di chuyển & đổi cỡ vùng (3.2)
Ở chế độ khoanh vùng trên `images-pick.html`:
- [ ] M1. Vẽ một vùng → vùng vừa vẽ có viền đậm + **8 ô vuông trắng** (4 góc, 4 cạnh) + kích thước ở góc dưới phải.
- [ ] M2. Rê chuột lên thân vùng → con trỏ ✥ (move); lên điểm nắm → con trỏ mũi tên đổi cỡ (↔ ↕ ⤡ ⤢) đúng hướng.
- [ ] M3. Kéo thân vùng → vùng di chuyển, giữ nguyên kích thước, KHÔNG tạo vùng mới, không chuyển trang (Case B).
- [ ] M4. Kéo vùng ra quá mép ảnh → vùng dừng sát mép, không lòi ra ngoài.
- [ ] M5. Kéo từng điểm nắm (góc + cạnh) → chỉ các cạnh tương ứng di chuyển; kéo ra ngoài ảnh → cạnh dừng ở mép ảnh.
- [ ] M6. Kéo cạnh trên xuống quá cạnh dưới → vùng còn mỏng ~10 px, không lộn ngược.
- [ ] M7. Vẽ vùng thứ 2 → điểm nắm chuyển sang vùng mới; click vùng cũ → điểm nắm quay về vùng cũ.
- [ ] M8. Kéo điểm nắm rồi thả chuột NGOÀI cửa sổ Chrome → vùng dừng đúng chỗ, không bị "dính" theo chuột.
- [ ] M9. Esc thoát chế độ → hết điểm nắm; click lên vùng ở Case B → link của trang chạy (URL thành `#next`).

### N. Hệ toạ độ (3.3)
- [ ] N1. `npm run test` → `Test Files 2 passed`, `Tests 20 passed`.
- [ ] N2. Mở `http://127.0.0.1:5500/images-coords.html`, bật khoanh vùng. Với mỗi case: nhấn ở góc trên trái BÊN TRONG khung, kéo ra quá góc dưới phải → dòng **Ảnh gốc** trong panel khớp số in đậm trên trang (Case 1: `0, 0 · 800×1200`; Case 2: `0, 0 · 800×1200`; Case 3: `0, 300 · 800×600`; Case 4: CSS rộng 460, Ảnh gốc `0, 0 · 800×1200`; Case 5: `0, 0 · 300×300`). Sai lệch ±1–2 px do điểm nhấn không đúng mép là bình thường.
- [ ] N3. Case 2: khoanh CHỈ dải sọc vàng bên trái → Ảnh gốc rộng **0**.
- [ ] N4. Cuộn trang → dòng CSS px và Device đổi, dòng Ảnh gốc KHÔNG đổi.
- [ ] N5. Ctrl + (zoom 125%) → Device ghi `(×1.25)`, Device ≈ CSS × 1.25; Ảnh gốc KHÔNG đổi. Ctrl 0 để về 100%.
- [ ] N6. (Nếu màn hình laptop đặt scale 125–150% trong Windows) Device ghi `(×1.25)` / `(×1.5)` ngay cả ở zoom 100%.

### O. Chụp vùng (3.4)
- [ ] O1. `npm run check` → `Tests 27 passed`.
- [ ] O2. Trên `images-pick.html` (hoặc trang truyện thật): bật khoanh vùng, khoanh quanh một bong bóng thoại → bấm **📸** ở dòng V1 trong danh sách (từ 3.5) → UI MangaLens chớp tắt rất nhanh → ảnh thu nhỏ đúng nội dung bong bóng.
- [ ] O3. Ảnh xem trước KHÔNG có viền vàng, nhãn V1, hay panel lọt vào.
- [ ] O4. Dòng dưới ảnh: kích thước ≈ kích thước vùng × tỉ lệ (zoom 100% trên màn hình 100% → `×1`). Bấm **Tải PNG** → file `mangalens-V1.png` mở ra đúng nội dung, chữ nét.
- [ ] O5. Ctrl + (125%) → khoanh + chụp lại → `×1.25`, ảnh vẫn đúng chỗ, không lệch. Ctrl 0 để về 100%.
- [ ] O6. Khoanh một vùng, cuộn để vùng ra khỏi màn hình, rồi bấm Chụp → trang tự cuộn về vùng, ảnh chụp đúng.
- [ ] O7. Case D (khung cuộn riêng): khoanh vùng, cuộn KHUNG để che bớt vùng → Chụp → có cảnh báo "⚠ Chỉ chụp được phần vùng đang hiển thị".
- [ ] O8. Di chuyển / đổi cỡ vùng sau khi chụp → ảnh xem trước biến mất (ảnh cũ không còn đúng), chụp lại được.
- [ ] O9. Bấm Chụp liên tục nhanh 3–4 lần → không báo lỗi (tự chờ khi vượt giới hạn 2 lần/giây của Chrome).
- [ ] O10. Trên ảnh cross-origin (Case 5 `images-basic.html` — "khoá pixel") → vẫn chụp được bình thường.

### P. Danh sách vùng & chụp tất cả (3.5)
- [ ] P1. Khoanh 2 vùng trên cùng một ảnh (cùng màn hình) + 1 vùng trên ảnh ở xa phía dưới → danh sách "Vùng (3)" hiện V1–V3, mỗi dòng "chưa chụp".
- [ ] P2. Cuộn lên đầu trang → **📸 Chụp tất cả** → nút "Đang chụp 1/3… 3/3", trang tự cuộn tới vùng xa → dòng xanh "Đã chụp 3 vùng bằng **2** lần chụp màn hình".
- [ ] P3. Mỗi dòng có ảnh thu nhỏ + kích thước px. Click ảnh thu nhỏ → ảnh lớn giữa màn hình, nền tối; Tải PNG hoạt động.
- [ ] P4. Esc → đóng ảnh lớn, VẪN ở chế độ khoanh vùng (nút vẫn "Dừng khoanh vùng"). Esc lần nữa → thoát chế độ. Click nền tối cũng đóng ảnh lớn.
- [ ] P5. Click tên vùng (V3) trong danh sách → trang cuộn tới V3, V3 có 8 điểm nắm (đang chỉnh).
- [ ] P6. ✕ ở V2 → V2 biến mất khỏi trang và danh sách, V3 cũ thành V2 và vẫn giữ ảnh chụp.
- [ ] P7. Di chuyển một vùng đã chụp → dòng đó về "Bấm 📸 để chụp" (ảnh cũ bị bỏ).
- [ ] P8. Khoanh nhiều vùng (8–10) → panel có thanh cuộn, không tràn khỏi màn hình.

### Q. Phím tắt & zoom (3.6)
Panel đang mở, focus ở trang (click vào chỗ trống trên trang trước).
- [ ] Q1. **Alt+Shift+R** → bật chế độ khoanh vùng; nhấn lần nữa → tắt.
- [ ] Q2. Vẽ một vùng → **→ → →** dịch phải từng 1 px; **Shift+↓** dịch xuống 10 px; trang KHÔNG cuộn theo.
- [ ] Q3. **Delete** (hoặc Backspace) → xoá vùng đang chỉnh.
- [ ] Q4. Khoanh 2–3 vùng → **Alt+Shift+C** → chụp tất cả (giống nút 📸 Chụp tất cả).
- [ ] Q5. Tắt chế độ khoanh vùng → mũi tên / Delete hoạt động như bình thường của trang (cuộn trang…).
- [ ] Q6. Bộ gõ tiếng Việt (Unikey/EVKey) đang BẬT → Alt+Shift+R / Alt+Shift+C vẫn hoạt động.
- [ ] Q7. Panel → mở "⌨ Phím tắt" → bảng 6 phím tắt.
- [ ] Q8. Zoom **125%** và **150%** (Ctrl +): khoanh một bong bóng thoại → 📸 → ảnh xem lớn đúng nội dung, không lệch, không mất mép chữ. Ctrl 0 để về 100%.

---

## Phase 4 — OCR

### R. Backend FastAPI (4.1)
- [ ] R1. `cd backend` → `.venv\Scripts\python -m pytest` → `8 passed`. `cd extension` → `npm run check` → `Tests 38 passed`.
- [ ] R2. `.venv\Scripts\python -m app` (hoặc `--port 8010`) → dòng `MangaLens backend -> http://127.0.0.1:…`, không lỗi Unicode.
- [ ] R3. Trình duyệt mở `http://127.0.0.1:<cổng>/health` → JSON có `"service":"mangalens-backend"`; mở `/docs` → trang Swagger.
- [ ] R4. Popup extension (URL backend đúng cổng) → chấm xanh "Đã kết nối", dòng chi tiết có `v0.1.0`.
- [ ] R5. Đặt URL backend về `http://127.0.0.1:8000` trong khi cổng 8000 là chương trình khác → popup báo đỏ "…chương trình khác, không phải backend MangaLens" (không báo xanh nhầm).
- [ ] R6. Tắt backend (Ctrl+C) → popup ↻ → "Không kết nối được (backend chưa chạy?)".
- [ ] R7. (Tuỳ chọn) PowerShell: `curl.exe -X POST http://127.0.0.1:<cổng>/ocr` → **403** (thiếu header).

### S. PaddleOCR (4.2)
Thư mục `backend`:
- [ ] S1. `.venv\Scripts\python -m pip install -r requirements-dev.txt` (lần đầu ~1–2 phút, ~300 MB).
- [ ] S2. `.venv\Scripts\python scripts\ocr_try.py --samples` → lần đầu tải model (~230 MB), cuối cùng bảng "Do chinh xac": 5 dòng **100.0%**.
- [ ] S3. Tải 1 ảnh vùng từ panel (Tải PNG) của trang truyện thật → `.venv\Scripts\python scripts\ocr_try.py <đường dẫn PNG> --lang ja|ko|zh` → xem chữ đọc được có đúng không, ghi lại vào Ghi chú.
- [ ] S4. `.venv\Scripts\python -m pytest` → `10 passed`.
- [ ] S5. Mở `http://127.0.0.1:<cổng>/health` → `"ocr":"installed"`.

### T. POST /ocr (4.3)
Backend đang chạy (`.venv\Scripts\python -m app --port 8010`), PowerShell ở thư mục `test-pages\ocr-samples`:
- [ ] T1. `curl.exe -X POST "http://127.0.0.1:8010/ocr?lang=ja" -H "X-MangaLens-Client: extension" -H "Content-Type: image/png" --data-binary "@ja_vertical.png"` → JSON có `"lines"` = おはよう！, 元気？ và `"elapsedMs"`.
- [ ] T2. Bỏ `-H "X-MangaLens-Client: extension"` → `403`.
- [ ] T3. `?lang=fr` → `422`; `--data-binary "@samples.json"` → `400 Không đọc được ảnh`.
- [ ] T4. Mở `http://127.0.0.1:8010/docs` → mục **POST /ocr** → Try it out → lang `ko`, X-MangaLens-Client `extension`, chọn file `ko_bubble.png` → Execute → 200, chữ Hàn đúng.
- [ ] T5. Tắt rồi bật lại backend → request đầu tiên mất ~3 s, các lần sau < 1.5 s.
- [ ] T6. `.venv\Scripts\python -m pytest` → `19 passed`.

### U. Extension ↔ backend OCR (4.4)
- [ ] U1. `cd extension` → `npm run check` → `Tests 48 passed | 1 skipped`.
- [ ] U2. Bật backend (`.venv\Scripts\python -m app --port 8010`), rồi trong PowerShell ở thư mục `extension`: `$env:MANGALENS_BACKEND_URL = "http://127.0.0.1:8010"; npx vitest run src/background/ocr.integration.test.ts` → `1 passed`; cửa sổ backend có 2 dòng `POST /ocr?lang=ja|ko … 200 OK`.
- [ ] U3. ⚙ Cài đặt → mục **Truyện** → chọn "Tiếng Hàn" → đóng/mở lại trang → vẫn là Tiếng Hàn. "Khôi phục mặc định" → về Tiếng Nhật.
- (Nút "Đọc chữ" trên panel có ở 4.5 — khi đó test OCR từ trang truyện thật.)

### Ghi chú kết quả
| Mục | Kết quả | Ghi chú |
|---|---|---|
| | | |
