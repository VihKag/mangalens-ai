/**
 * "Dịch cả ảnh" (Phase 9.3) — hàm THUẦN, có unit test.
 *
 * captureVisibleTab chỉ chụp được phần đang hiện trên màn hình, nên vùng tự tạo = PHẦN NHÌN THẤY
 * của ảnh (ảnh webtoon cao hơn màn hình → dịch từng đoạn khi cuộn tới), theo toạ độ tương đối 0–1
 * như mọi vùng khác (stores/regions.ts).
 */
import type { Box } from '@/features/image-selection/visibleRect';

export interface RelativeRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Phần nhìn thấy nhỏ hơn mức này (CSS px) → bỏ qua (mép ảnh vừa ló vào màn hình). */
export const MIN_VISIBLE_PX = 100;

/** Phần nhìn thấy của ảnh → vùng tương đối; null nếu thấy quá ít. */
export function visiblePartAsRegion(
  imageRect: { left: number; top: number; width: number; height: number },
  visible: Box,
  minVisiblePx = MIN_VISIBLE_PX,
): RelativeRect | null {
  if (imageRect.width <= 0 || imageRect.height <= 0) return null;
  if (visible.right - visible.left < minVisiblePx || visible.bottom - visible.top < minVisiblePx) return null;
  const clamp = (value: number) => Math.min(1, Math.max(0, value));
  const left = clamp((visible.left - imageRect.left) / imageRect.width);
  const top = clamp((visible.top - imageRect.top) / imageRect.height);
  const right = clamp((visible.right - imageRect.left) / imageRect.width);
  const bottom = clamp((visible.bottom - imageRect.top) / imageRect.height);
  if (right <= left || bottom <= top) return null;
  return { x: left, y: top, width: right - left, height: bottom - top };
}

/** Hai vùng gần như trùng nhau (lệch mỗi cạnh ≤ `tolerance` theo tỉ lệ ảnh) → dùng lại vùng cũ. */
export function isSameRect(a: RelativeRect, b: RelativeRect, tolerance = 0.01): boolean {
  return (
    Math.abs(a.x - b.x) <= tolerance &&
    Math.abs(a.y - b.y) <= tolerance &&
    Math.abs(a.x + a.width - (b.x + b.width)) <= tolerance &&
    Math.abs(a.y + a.height - (b.y + b.height)) <= tolerance
  );
}
