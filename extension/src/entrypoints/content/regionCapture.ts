/**
 * Chụp vùng từ phía content script (Phase 3.4 – 3.5).
 *
 * Một "lượt" chụp:
 *  1. Cuộn cửa sổ cho vùng ĐẦU TIÊN còn lại lọt vào màn hình.
 *  2. Gom mọi vùng còn lại cũng đang nằm TRỌN trên màn hình vào cùng lượt
 *     → chụp MỘT lần, cắt nhiều mảnh (Chrome giới hạn 2 lần chụp/giây).
 *  3. Giấu UI MangaLens → chờ trình duyệt vẽ lại → nhờ background chụp + cắt.
 *  4. Hiện lại UI (kể cả khi lỗi — finally).
 * Lặp tới khi hết vùng.
 */
import { getImageElement } from '@/features/image-detection/imageRegistry';
import { relativeToCss, type Rect } from '@/features/region-selection/coordinates';
import { intersectRects } from '@/features/region-selection/crop';
import { getVisibleBox } from '@/features/image-selection/visibleRect';
import { sendToBackground } from '@/messaging/core';
import { useRegions, type Region, type RegionCapture } from '@/stores/regions';

const SCROLL_MARGIN_PX = 16;
/** Khoảng cách tối thiểu giữa 2 lần chụp (Chrome: tối đa 2 lần/giây). */
const MIN_CAPTURE_INTERVAL_MS = 550;

let lastCaptureAt = 0;

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Chờ n frame: sau 2 frame, trạng thái mới (UI đã giấu, đã cuộn) chắc chắn đã được vẽ. */
function waitFrames(count: number): Promise<void> {
  return new Promise((resolve) => {
    const step = (remaining: number) => {
      if (remaining === 0) resolve();
      else requestAnimationFrame(() => step(remaining - 1));
    };
    step(count);
  });
}

function regionCssRect(region: Region, image: HTMLImageElement): Rect {
  const rect = image.getBoundingClientRect();
  return relativeToCss(region, { x: rect.left, y: rect.top, width: rect.width, height: rect.height });
}

/** Cuộn cửa sổ (không phải khung cuộn bên trong) để vùng lọt vào màn hình nếu có thể. */
export function scrollRegionIntoView(region: Region): void {
  const image = getImageElement(region.imageId);
  if (image === undefined) return;
  const css = regionCssRect(region, image);
  let dy = 0;
  if (css.y < SCROLL_MARGIN_PX || css.height > window.innerHeight - 2 * SCROLL_MARGIN_PX) {
    dy = css.y - SCROLL_MARGIN_PX; // vùng cao hơn màn hình → căn mép trên
  } else if (css.y + css.height > window.innerHeight - SCROLL_MARGIN_PX) {
    dy = css.y + css.height - (window.innerHeight - SCROLL_MARGIN_PX);
  }
  let dx = 0;
  if (css.x < 0) dx = css.x - SCROLL_MARGIN_PX;
  else if (css.x + css.width > window.innerWidth) dx = css.x + css.width - window.innerWidth + SCROLL_MARGIN_PX;
  if (dx !== 0 || dy !== 0) window.scrollBy({ left: dx, top: dy, behavior: 'instant' });
}

interface CaptureTarget {
  region: Region;
  /** Phần vùng nhìn thấy được, CSS px. */
  visible: Rect;
  /** Chỉ thấy được một phần vùng. */
  partial: boolean;
}

/** Vùng này hiện có chụp được không, chụp được phần nào. null = không thấy trên màn hình. */
function captureTarget(region: Region): CaptureTarget | null {
  const image = getImageElement(region.imageId);
  if (image === undefined) return null;
  const css = regionCssRect(region, image);
  const box = getVisibleBox(image);
  if (box === null) return null;
  const visible = intersectRects(css, { x: box.left, y: box.top, width: box.right - box.left, height: box.bottom - box.top });
  if (visible === null) return null;
  return { region, visible, partial: visible.width * visible.height < css.width * css.height * 0.99 };
}

export interface CaptureReport {
  /** Ảnh chụp theo id vùng. */
  captures: Map<string, RegionCapture>;
  /** Lỗi theo id vùng (vùng không chụp được). */
  errors: Map<string, string>;
  /** Số lần gọi captureVisibleTab đã dùng. */
  screenshots: number;
}

/**
 * Chụp danh sách vùng theo thứ tự. Gom các vùng cùng nằm trên màn hình.
 * `onProgress(xong, tổng)` để UI hiện tiến độ.
 */
export async function captureRegionsOnPage(
  regions: readonly Region[],
  onProgress?: (done: number, total: number) => void,
): Promise<CaptureReport> {
  const report: CaptureReport = { captures: new Map(), errors: new Map(), screenshots: 0 };
  let remaining = [...regions];

  while (remaining.length > 0) {
    const first = remaining[0];
    if (first === undefined) break;

    scrollRegionIntoView(first);
    await waitFrames(2);

    // Vùng đầu tiên: chụp kể cả khi chỉ thấy một phần. Vùng khác: chỉ gom nếu thấy TRỌN.
    const batch: CaptureTarget[] = [];
    for (const region of remaining) {
      const target = captureTarget(region);
      if (target !== null && (region === first || !target.partial)) batch.push(target);
    }
    if (batch[0]?.region !== first) {
      report.errors.set(first.id, 'Vùng không nằm trên màn hình (ảnh bị ẩn hoặc khung cuộn che hết).');
      remaining = remaining.slice(1);
      continue;
    }

    const wait = lastCaptureAt + MIN_CAPTURE_INTERVAL_MS - Date.now();
    if (wait > 0) await sleep(wait);

    const store = useRegions.getState();
    store.setCapturing(true);
    try {
      await waitFrames(2);
      lastCaptureAt = Date.now();
      report.screenshots += 1;
      const result = await sendToBackground('bg:captureRegions', {
        rects: batch.map((target) => target.visible),
        viewportWidth: window.innerWidth,
      });
      const capturedAt = Date.now();
      batch.forEach((target, index) => {
        const crop = result.crops[index];
        if (crop !== undefined) {
          report.captures.set(target.region.id, { ...crop, scale: result.scale, partial: target.partial, capturedAt });
        }
      });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      for (const target of batch) report.errors.set(target.region.id, message);
    } finally {
      store.setCapturing(false);
    }

    const handled = new Set(batch.map((target) => target.region.id));
    remaining = remaining.filter((region) => !handled.has(region.id));
    onProgress?.(regions.length - remaining.length, regions.length);
  }

  return report;
}
