/**
 * Vùng "cả ảnh" lấy pixel từ FILE GỐC thay vì chụp màn hình (2026-12-08).
 *
 *   1. fetch ảnh ngay trong content script (cùng origin, blob:/data:, CDN cho phép CORS, trình xem PDF);
 *      bị chặn → nhờ background (bg:fetchImage, cần quyền host cho origin ảnh).
 *   2. Ảnh hợp lệ (features/prefetch/fullImage.ts: không phải dải webtoon, không quá nhỏ) → vùng
 *      {0,0,1,1} + "ảnh chụp" = file đó → runOcr thấy đã có ảnh nên KHÔNG chụp màn hình nữa.
 *   3. Không đọc được / không hợp lệ → null: nơi gọi quay về cách cũ (chụp phần đang thấy).
 *
 * Mỗi ảnh chỉ tải một lần mỗi phiên (nhớ promise theo id ảnh).
 */
import { getImageElement } from '@/features/image-detection/imageRegistry';
import { FULL_RECT, isBackendImageType, planFullImage } from '@/features/prefetch/fullImage';
import { isSameRect } from '@/features/region-selection/wholeImage';
import { blobToDataUrl } from '@/lib/dataUrl';
import { sendToBackground } from '@/messaging/core';
import { nextRegionId, useRegions, type RegionCapture } from '@/stores/regions';

async function fetchInPage(url: string): Promise<Blob | null> {
  try {
    const response = await fetch(url, { cache: 'force-cache' });
    return response.ok ? await response.blob() : null;
  } catch {
    return null; // CORS chặn / mạng lỗi
  }
}

async function fetchViaBackground(url: string): Promise<Blob | null> {
  if (!/^https?:\/\//i.test(url)) return null;
  try {
    const { dataUrl } = await sendToBackground('bg:fetchImage', { url });
    return await (await fetch(dataUrl)).blob();
  } catch {
    return null; // chưa có quyền đọc ảnh ở origin này
  }
}

/** Đọc file của ảnh `img` thành "ảnh chụp" cả ảnh; null nếu không đọc được hoặc ảnh không hợp lệ. */
export async function loadFullImage(img: HTMLImageElement): Promise<RegionCapture | null> {
  const url = img.currentSrc || img.src;
  if (url === '') return null;
  // Lọc sớm theo kích thước hiển thị (tỉ lệ khung giống file) → khỏi tải dải webtoon.
  if (img.naturalWidth > 0 && planFullImage(img.naturalWidth * 4, img.naturalHeight * 4) === null) return null;

  const blob = (await fetchInPage(url)) ?? (await fetchViaBackground(url));
  if (blob === null || !blob.type.startsWith('image/')) return null;

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    return null;
  }
  try {
    const plan = planFullImage(bitmap.width, bitmap.height);
    if (plan === null) return null;
    let output = blob;
    if (plan.resize || !isBackendImageType(blob.type)) {
      const canvas = new OffscreenCanvas(plan.width, plan.height);
      const context = canvas.getContext('2d');
      if (context === null) return null;
      context.drawImage(bitmap, 0, 0, plan.width, plan.height);
      output = await canvas.convertToBlob({ type: 'image/png' });
    }
    const shown = img.getBoundingClientRect().width;
    return {
      dataUrl: await blobToDataUrl(output),
      width: plan.width,
      height: plan.height,
      scale: shown > 0 ? plan.width / shown : 1,
      partial: false,
      capturedAt: Date.now(),
    };
  } finally {
    bitmap.close();
  }
}

/** Vùng cả ảnh (đã có ảnh từ file) của ảnh này, nếu có. */
export function fullRegionOf(imageId: string): string | undefined {
  const { regions, captures } = useRegions.getState();
  return regions.find(
    (region) => region.imageId === imageId && isSameRect(region, FULL_RECT) && captures[region.id] !== undefined,
  )?.id;
}

const loading = new Map<string, Promise<string | null>>();

/**
 * Id vùng cả ảnh (tạo mới nếu cần, đã gắn ảnh từ file) cho ảnh `imageId`; null = không dùng được
 * cách này (nơi gọi quay về chụp màn hình). Gọi lại cho cùng ảnh → dùng chung lần tải đang chạy.
 */
export function prepareFullImageRegion(imageId: string): Promise<string | null> {
  const existing = fullRegionOf(imageId);
  if (existing !== undefined) return Promise.resolve(existing);
  const pending = loading.get(imageId);
  if (pending !== undefined) return pending;

  const task = (async () => {
    const img = getImageElement(imageId);
    if (img === undefined) return null;
    const capture = await loadFullImage(img);
    if (capture === null) return null;
    const again = fullRegionOf(imageId); // trong lúc tải, nơi khác đã tạo
    if (again !== undefined) return again;
    const store = useRegions.getState();
    const id = nextRegionId();
    store.addRegion({ id, imageId, ...FULL_RECT });
    store.setCapture(id, capture);
    return id;
  })().finally(() => loading.delete(imageId));
  loading.set(imageId, task);
  return task;
}
