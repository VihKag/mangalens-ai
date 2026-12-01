/**
 * Tính vùng cắt trên ẢNH CHỤP MÀN HÌNH (Phase 3.4) — hàm thuần, có unit test.
 *
 * Vì sao không nhân thẳng devicePixelRatio của trang?
 *  devicePixelRatio có thể là số lẻ (1.25, 1.1…) và Chrome làm tròn kích thước ảnh
 *  chụp → tỉ lệ thật = chiều rộng ảnh chụp ÷ chiều rộng viewport (CSS px).
 *  Đo trực tiếp từ ảnh chụp ("hiệu chỉnh") luôn khớp với pixel thực tế.
 */
import { cssToDevice, type Rect, type Size } from './coordinates';

export interface CropPlan {
  /** Tỉ lệ CSS px → pixel ảnh chụp, đo từ ảnh chụp thật. */
  scale: number;
  /** Vùng cắt trên ảnh chụp (số nguyên, đã kẹp trong ảnh). */
  device: Rect;
}

/**
 * @param cssRect      vùng cần cắt, CSS px so với viewport (góc trên trái màn hình)
 * @param viewportWidth window.innerWidth của trang lúc chụp (CSS px)
 * @param screenshot   kích thước ảnh chụp (pixel)
 */
export function planCrop(cssRect: Rect, viewportWidth: number, screenshot: Size): CropPlan {
  const scale = viewportWidth > 0 ? screenshot.width / viewportWidth : 1;
  return { scale, device: cssToDevice(cssRect, scale, screenshot) };
}

/** Giao của hai hình chữ nhật; null nếu không chồng lên nhau. */
export function intersectRects(a: Rect, b: Rect): Rect | null {
  const left = Math.max(a.x, b.x);
  const top = Math.max(a.y, b.y);
  const right = Math.min(a.x + a.width, b.x + b.width);
  const bottom = Math.min(a.y + a.height, b.y + b.height);
  return right > left && bottom > top ? { x: left, y: top, width: right - left, height: bottom - top } : null;
}
