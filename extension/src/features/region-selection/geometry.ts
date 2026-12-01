/**
 * Phép tính hình học cho vùng (Phase 3.2) — hàm THUẦN: chỉ nhận số, trả số,
 * không đụng DOM hay store → dễ hiểu, dễ kiểm tra.
 *
 * Mọi toạ độ là TƯƠNG ĐỐI 0–1 so với khung ảnh (xem stores/regions.ts).
 * dx, dy = quãng chuột đã kéo KỂ TỪ LÚC NHẤN, cũng đã đổi sang tỉ lệ ảnh.
 * Luôn tính từ vị trí ban đầu (start) chứ không cộng dồn từng bước nhỏ
 * → không bị sai số tích luỹ khi kéo lâu.
 */

export interface RegionGeometry {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** 8 điểm nắm: n = trên, s = dưới, e = phải, w = trái (theo hướng la bàn). */
export type ResizeHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export const RESIZE_HANDLES: readonly ResizeHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value));

/** Di chuyển cả vùng; giữ nguyên kích thước và không cho ra khỏi ảnh. */
export function moveRegion(start: RegionGeometry, dx: number, dy: number): RegionGeometry {
  return {
    x: clamp(start.x + dx, 0, 1 - start.width),
    y: clamp(start.y + dy, 0, 1 - start.height),
    width: start.width,
    height: start.height,
  };
}

/**
 * Kéo một điểm nắm để đổi kích thước.
 * Chỉ những cạnh có trong tên handle mới di chuyển (vd. 'ne' → cạnh trên + cạnh phải).
 * Cạnh bị kẹp trong ảnh (0–1) và không được vượt qua cạnh đối diện
 * (luôn chừa tối thiểu minWidth × minHeight).
 */
export function resizeRegion(
  start: RegionGeometry,
  handle: ResizeHandle,
  dx: number,
  dy: number,
  minWidth: number,
  minHeight: number,
): RegionGeometry {
  let left = start.x;
  let top = start.y;
  let right = start.x + start.width;
  let bottom = start.y + start.height;

  if (handle.includes('w')) left = clamp(left + dx, 0, right - minWidth);
  if (handle.includes('e')) right = clamp(right + dx, left + minWidth, 1);
  if (handle.includes('n')) top = clamp(top + dy, 0, bottom - minHeight);
  if (handle.includes('s')) bottom = clamp(bottom + dy, top + minHeight, 1);

  return { x: left, y: top, width: right - left, height: bottom - top };
}
