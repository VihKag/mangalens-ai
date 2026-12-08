/**
 * Dịch cả ảnh từ FILE GỐC + dịch trước ảnh kế tiếp (2026-12-08) — hàm THUẦN, có unit test.
 *
 * Trước đây pixel chỉ lấy được bằng chụp màn hình (captureVisibleTab) → chỉ dịch được phần đang
 * hiện, phải giấu UI lúc chụp, và ảnh chụp lệch theo vị trí cuộn nên không cache OCR được.
 * Đọc được file ảnh (blob/data URL, cùng origin, CDN cho phép CORS, trình xem PDF, hoặc user đã
 * cho quyền đọc ảnh mọi trang) → dịch trọn ảnh, cả ảnh chưa cuộn tới, và cùng file = cùng byte
 * → cache OCR trúng (lib/ocrCache.ts).
 */

/** Cạnh dài hơn mức này → thu nhỏ trước khi gửi OCR (backend nhận tối đa 4096 px; to hơn chỉ chậm thêm). */
export const FULL_IMAGE_MAX_SIDE = 2400;
/** Cạnh ngắn hơn mức này → không phải trang truyện (icon, ảnh nhỏ). */
export const FULL_IMAGE_MIN_SIDE = 200;
/** Dài/rộng quá tỉ lệ này = dải webtoon → vẫn dịch từng đoạn đang thấy như cũ (OCR cả dải quá chậm). */
export const FULL_IMAGE_MAX_ASPECT = 2.5;

export interface FullImagePlan {
  /** Kích thước ảnh gửi OCR. */
  width: number;
  height: number;
  /** Phải vẽ lại cỡ nhỏ hơn (không gửi nguyên file). */
  resize: boolean;
}

/** Ảnh `width × height` (pixel thật của file) có dịch trọn được không, gửi OCR ở cỡ nào; null = không. */
export function planFullImage(width: number, height: number): FullImagePlan | null {
  if (!(width > 0 && height > 0)) return null;
  if (Math.min(width, height) < FULL_IMAGE_MIN_SIDE) return null;
  if (Math.max(width, height) / Math.min(width, height) > FULL_IMAGE_MAX_ASPECT) return null;
  const longest = Math.max(width, height);
  if (longest <= FULL_IMAGE_MAX_SIDE) return { width, height, resize: false };
  const ratio = FULL_IMAGE_MAX_SIDE / longest;
  return { width: Math.round(width * ratio), height: Math.round(height * ratio), resize: true };
}

/** Loại ảnh backend đọc được nguyên file (khác → vẽ lại thành PNG). */
export function isBackendImageType(type: string): boolean {
  return type === 'image/png' || type === 'image/jpeg' || type === 'image/webp';
}

/** Vùng "cả ảnh" theo toạ độ tương đối của stores/regions.ts. */
export const FULL_RECT = { x: 0, y: 0, width: 1, height: 1 } as const;

export interface ImageBox {
  id: string;
  /** Toạ độ so với viewport (getBoundingClientRect), CSS px. */
  top: number;
  bottom: number;
  left: number;
}

/**
 * Ảnh nên dịch trước: theo thứ tự đọc (trên → dưới, trái → phải), bỏ ảnh đã cuộn qua,
 * lấy các ảnh đang hiện + `ahead` ảnh kế tiếp, trừ ảnh đã xử lý (`skip`).
 */
export function pickPrefetchTargets(
  images: readonly ImageBox[],
  viewportHeight: number,
  skip: ReadonlySet<string>,
  ahead: number,
): string[] {
  if (ahead <= 0) return [];
  const ordered = images.filter((image) => image.bottom > 0).sort((a, b) => a.top - b.top || a.left - b.left);
  const visible = ordered.filter((image) => image.top < viewportHeight).length;
  return ordered
    .slice(0, visible + ahead)
    .map((image) => image.id)
    .filter((id) => !skip.has(id));
}
