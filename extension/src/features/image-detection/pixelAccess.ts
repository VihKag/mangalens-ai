/**
 * Ảnh này có ĐỌC ĐƯỢC PIXEL bằng canvas không? (Phase 2.6)
 *
 * Quy tắc của trình duyệt (không phải heuristic):
 *  - Ảnh cùng origin với trang, hoặc data:/blob: → đọc được.
 *  - Ảnh khác origin, tải KHÔNG có thuộc tính crossorigin → vẽ lên canvas thì canvas
 *    bị "tainted" (nhiễm bẩn): getImageData()/toBlob() ném SecurityError.
 *  - Ảnh khác origin, tải CÓ crossorigin="anonymous" và server trả header
 *    Access-Control-Allow-Origin → đọc được. (Nếu server không trả header,
 *    trình duyệt từ chối tải luôn → ảnh "lỗi tải", không bao giờ tới được đây.)
 *
 * Vì sao quan trọng?
 *  - MVP (Phase 3) chụp vùng bằng chrome.tabs.captureVisibleTab → chụp PIXEL MÀN HÌNH,
 *    không đụng tới canvas của trang → ảnh tainted vẫn dịch được. (Quyết định D4.)
 *  - Phase 7 (dịch đè lên ảnh, cần ảnh gốc độ phân giải cao) sẽ phải lấy file gốc:
 *    ảnh "readable" → vẽ canvas trực tiếp; ảnh "tainted" → background fetch(src)
 *    với host permission (extension không bị CORS chặn).
 *
 * Giới hạn: ảnh cùng origin nhưng server REDIRECT sang origin khác vẫn bị taint —
 * không phát hiện được từ URL (hiếm gặp).
 */

export type PixelAccess = 'readable' | 'tainted';

/** URL ảnh có khác origin với trang không (data:/blob: luôn coi là cùng origin). */
export function isCrossOriginUrl(src: string): boolean {
  try {
    const url = new URL(src, document.baseURI);
    if (url.protocol === 'data:' || url.protocol === 'blob:') return false;
    return url.origin !== window.location.origin;
  } catch {
    return true; // URL lạ → coi như cross-origin cho an toàn
  }
}

/** Gọi cho ảnh ĐÃ TẢI XONG. */
export function getPixelAccess(img: HTMLImageElement, isCrossOrigin: boolean): PixelAccess {
  if (!isCrossOrigin) return 'readable';
  // img.crossOrigin: null nếu không có thuộc tính; "anonymous"/"use-credentials" nếu có.
  // Đã tải xong với thuộc tính này ⇒ server đã cho phép CORS.
  return img.crossOrigin !== null ? 'readable' : 'tainted';
}
