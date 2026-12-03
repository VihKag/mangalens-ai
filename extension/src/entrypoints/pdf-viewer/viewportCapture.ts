/**
 * bg:captureRegions trong trình xem PDF (2026-12-03): thay vì chụp màn hình (captureVisibleTab),
 * tự vẽ "ảnh viewport" từ các ảnh trang PDF đang hiện ở độ phân giải ≥ 2× rồi cắt như ảnh chụp.
 * Lợi: nét hơn màn hình (ảnh trang vẽ ở 2× trở lên), không lọt UI vào ảnh, không cần quyền chụp tab.
 */
import { cropRegions } from '@/background/captureRegion';
import type { CaptureRegionsRequest, CaptureRegionsResult } from '@/messaging/protocol';

export const PAGE_IMAGE_SELECTOR = 'img[data-pdf-page]';
const BACKGROUND = '#404040';

export async function captureFromPageImages(request: CaptureRegionsRequest): Promise<CaptureRegionsResult> {
  const scale = Math.max(2, window.devicePixelRatio);
  const canvas = new OffscreenCanvas(Math.round(window.innerWidth * scale), Math.round(window.innerHeight * scale));
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('Không tạo được canvas.');
  context.fillStyle = BACKGROUND;
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.imageSmoothingQuality = 'high';
  for (const image of document.querySelectorAll<HTMLImageElement>(PAGE_IMAGE_SELECTOR)) {
    const rect = image.getBoundingClientRect();
    if (rect.bottom < 0 || rect.top > window.innerHeight || rect.right < 0 || rect.left > window.innerWidth) continue;
    if (!image.complete || image.naturalWidth === 0) continue;
    context.drawImage(image, rect.left * scale, rect.top * scale, rect.width * scale, rect.height * scale);
  }
  const bitmap = canvas.transferToImageBitmap();
  try {
    return await cropRegions(bitmap, { ...request, viewportWidth: window.innerWidth });
  } finally {
    bitmap.close();
  }
}
