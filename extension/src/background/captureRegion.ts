/**
 * Chụp + cắt vùng (Phase 3.4) — chạy trong background service worker.
 *
 *   captureVisibleTab  → PNG của phần trang ĐANG HIỂN THỊ (pixel màn hình thật)
 *   createImageBitmap  → giải mã PNG thành bitmap
 *   OffscreenCanvas    → canvas không cần DOM (service worker không có document)
 *   drawImage(…)       → chép đúng hình chữ nhật cần cắt
 *   convertToBlob      → PNG → data URL để gửi về content script
 *
 * Quyền: cần `activeTab` trên tab đó — có được khi user bấm icon / phím tắt để
 * kích hoạt MangaLens. Chụp màn hình không bị CORS chặn (quyết định D4).
 */
import { browser, type Browser } from 'wxt/browser';

import { planCrop } from '@/features/region-selection/crop';
import { blobToDataUrl } from '@/lib/dataUrl';
import type { CaptureRegionsRequest, CaptureRegionsResult, CroppedImage } from '@/messaging/protocol';

/** Chrome cho tối đa 2 lần captureVisibleTab mỗi giây. */
const RATE_LIMIT_RETRY_MS = 600;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function captureTab(windowId: number): Promise<string> {
  try {
    return await browser.tabs.captureVisibleTab(windowId, { format: 'png' });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND')) {
      await sleep(RATE_LIMIT_RETRY_MS); // chụp quá nhanh → chờ rồi thử lại 1 lần
      return browser.tabs.captureVisibleTab(windowId, { format: 'png' });
    }
    if (/activeTab|all_urls|permission/i.test(message)) {
      throw new Error('Chưa có quyền chụp tab này. Nhấn Alt+Shift+L (hoặc bấm icon MangaLens) để kích hoạt lại rồi thử lại.');
    }
    throw new Error(`Không chụp được màn hình: ${message}`);
  }
}

/** Cắt một hình chữ nhật (pixel ảnh chụp) ra thành PNG. */
async function cropToPng(bitmap: ImageBitmap, device: { x: number; y: number; width: number; height: number }): Promise<CroppedImage> {
  if (device.width === 0 || device.height === 0) {
    throw new Error('Vùng nằm ngoài phần trang đang hiển thị.');
  }
  const canvas = new OffscreenCanvas(device.width, device.height);
  const context = canvas.getContext('2d');
  if (context === null) throw new Error('Không tạo được canvas.');
  // drawImage(nguồn, sx, sy, sw, sh, dx, dy, dw, dh): chép hình chữ nhật (sx,sy,sw,sh)
  // của ảnh chụp vào góc (0,0) của canvas, giữ nguyên kích thước (không co giãn).
  context.drawImage(bitmap, device.x, device.y, device.width, device.height, 0, 0, device.width, device.height);
  const blob = await canvas.convertToBlob({ type: 'image/png' });
  return { dataUrl: await blobToDataUrl(blob), width: device.width, height: device.height };
}

/** Chụp tab MỘT lần, cắt từng vùng theo thứ tự trong `request.rects`. */
export async function captureRegions(
  request: CaptureRegionsRequest,
  sender: Browser.runtime.MessageSender,
): Promise<CaptureRegionsResult> {
  const windowId = sender.tab?.windowId;
  if (windowId === undefined) throw new Error('Không xác định được tab cần chụp.');
  if (request.rects.length === 0) throw new Error('Không có vùng nào để chụp.');

  const screenshotUrl = await captureTab(windowId);
  const bitmap = await createImageBitmap(await (await fetch(screenshotUrl)).blob());
  try {
    return await cropRegions(bitmap, request);
  } finally {
    bitmap.close(); // giải phóng bộ nhớ bitmap ngay (ảnh chụp có thể vài MB)
  }
}

/**
 * Cắt các vùng (CSS px so với viewport) từ một "ảnh chụp" cả viewport.
 * Dùng chung cho ảnh chụp màn hình thật và trình xem PDF (ảnh viewport tự vẽ từ các trang).
 */
export async function cropRegions(bitmap: ImageBitmap, request: CaptureRegionsRequest): Promise<CaptureRegionsResult> {
  const screenshot = { width: bitmap.width, height: bitmap.height };
  let scale = 1;
  const crops: CroppedImage[] = [];
  for (const rect of request.rects) {
    const plan = planCrop(rect, request.viewportWidth, screenshot);
    scale = plan.scale;
    crops.push(await cropToPng(bitmap, plan.device));
  }
  return { scale, crops };
}
