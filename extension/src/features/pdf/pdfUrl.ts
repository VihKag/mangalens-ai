/**
 * Trình xem PDF (2026-12-03) — hàm THUẦN, có unit test.
 *
 * Chrome mở PDF bằng trình xem riêng của nó: extension không vẽ được lên đó. MangaLens mở lại
 * file trong trang của extension (`/pdf-viewer.html`, pdf.js), nơi mỗi trang PDF là một <img>
 * → dùng lại toàn bộ đường chọn vùng → OCR → dịch → vẽ như ảnh truyện trên web.
 */

/** Đường dẫn trang xem PDF trong extension (WXT: entrypoints/pdf-viewer/ → /pdf-viewer.html). */
export const VIEWER_PATH = '/pdf-viewer.html';

/** URL http(s)/file có đường dẫn kết thúc bằng .pdf (không phân biệt hoa thường, bỏ ?query #hash). */
export function isPdfUrl(raw: string | undefined): boolean {
  if (raw === undefined) return false;
  try {
    const url = new URL(raw);
    if (!['http:', 'https:', 'file:'].includes(url.protocol)) return false;
    return url.pathname.toLowerCase().endsWith('.pdf');
  } catch {
    return false;
  }
}

/** Tên file để hiện trên thanh tiêu đề: phần cuối đường dẫn, đã giải mã %xx. */
export function pdfNameFromUrl(raw: string): string {
  try {
    const last = new URL(raw).pathname.split('/').filter((part) => part !== '').pop() ?? '';
    return decodeURIComponent(last) || 'document.pdf';
  } catch {
    return 'document.pdf';
  }
}

/** Ảnh trang nét hơn màn hình ≥ 2 lần (OCR đọc chữ nhỏ tốt hơn), nhưng không quá `maxPx` (bộ nhớ). */
export function renderPixelWidth(displayCssWidth: number, pixelRatio: number, maxPx = 3000): number {
  const ratio = Math.max(2, pixelRatio);
  return Math.max(1, Math.min(maxPx, Math.round(displayCssWidth * ratio)));
}

export const MIN_ZOOM_WIDTH = 400;
export const MAX_ZOOM_WIDTH = 1600;
export const ZOOM_STEP = 100;

/** Bề rộng hiển thị trang sau khi bấm +/− (kẹp trong giới hạn). */
export function nextZoomWidth(current: number, direction: 1 | -1): number {
  return Math.min(MAX_ZOOM_WIDTH, Math.max(MIN_ZOOM_WIDTH, current + direction * ZOOM_STEP));
}
