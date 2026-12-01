/**
 * Chụp một vùng từ phía content script (Phase 3.4).
 *
 * Trình tự:
 *  1. Cuộn cửa sổ cho vùng nằm trọn trong màn hình (captureVisibleTab chỉ chụp
 *     phần ĐANG HIỂN THỊ).
 *  2. Tính vùng theo CSS px, cắt theo phần ảnh nhìn thấy được.
 *  3. Giấu UI MangaLens (khung vùng, panel) → chờ trình duyệt vẽ lại.
 *  4. Nhờ background chụp + cắt.
 *  5. Hiện lại UI (kể cả khi lỗi — dùng finally).
 */
import { getImageElement } from '@/features/image-detection/imageRegistry';
import { relativeToCss, type Rect } from '@/features/region-selection/coordinates';
import { intersectRects } from '@/features/region-selection/crop';
import { getVisibleBox } from '@/features/image-selection/visibleRect';
import { sendToBackground } from '@/messaging/core';
import { useRegions, type Region, type RegionCapture } from '@/stores/regions';

const SCROLL_MARGIN_PX = 16;

/** Chờ n frame: sau 2 frame, trạng thái mới (UI đã giấu) chắc chắn đã được vẽ ra màn hình. */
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
function scrollRegionIntoView(css: Rect): void {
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

export async function captureRegionOnPage(region: Region): Promise<RegionCapture> {
  const image = getImageElement(region.imageId);
  if (image === undefined) throw new Error('Ảnh chứa vùng không còn trên trang.');

  scrollRegionIntoView(regionCssRect(region, image));
  await waitFrames(2);

  const css = regionCssRect(region, image);
  const visibleBox = getVisibleBox(image);
  const visible =
    visibleBox === null
      ? null
      : intersectRects(css, {
          x: visibleBox.left,
          y: visibleBox.top,
          width: visibleBox.right - visibleBox.left,
          height: visibleBox.bottom - visibleBox.top,
        });
  if (visible === null) throw new Error('Vùng không nằm trên màn hình. Hãy cuộn tới vùng rồi thử lại.');
  const partial = visible.width * visible.height < css.width * css.height * 0.99;

  const store = useRegions.getState();
  store.setCapturing(true);
  try {
    await waitFrames(2);
    const result = await sendToBackground('bg:captureRegion', { rect: visible, viewportWidth: window.innerWidth });
    return { ...result, partial, capturedAt: Date.now() };
  } finally {
    store.setCapturing(false);
  }
}
