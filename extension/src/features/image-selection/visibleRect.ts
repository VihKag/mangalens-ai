/**
 * Tính phần NHÌN THẤY ĐƯỢC của một phần tử trên màn hình.
 *
 * getBoundingClientRect() trả về khung đầy đủ của ảnh, kể cả phần đã bị cuộn
 * khuất bên trong một khung cuộn riêng (overflow: auto/hidden/scroll).
 * Vẽ viền theo khung đầy đủ → viền "tràn" ra ngoài khung cuộn.
 * Hàm này lấy giao (intersection) của khung ảnh với khung của mọi phần tử cha
 * có cắt nội dung (overflow ≠ visible) và với viewport.
 */
export interface Box {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

function intersect(a: Box, b: Box): Box {
  return {
    top: Math.max(a.top, b.top),
    right: Math.min(a.right, b.right),
    bottom: Math.min(a.bottom, b.bottom),
    left: Math.max(a.left, b.left),
  };
}

function clipsContent(element: Element): boolean {
  const style = getComputedStyle(element);
  return style.overflowX !== 'visible' || style.overflowY !== 'visible';
}

/** Trả về null nếu phần tử hoàn toàn không nhìn thấy. */
export function getVisibleBox(element: Element): Box | null {
  let box: Box = element.getBoundingClientRect();

  for (let parent = element.parentElement; parent !== null; parent = parent.parentElement) {
    // <body>/<html> cuộn theo cả cửa sổ → đã được tính bằng viewport bên dưới.
    if (parent === document.body || parent === document.documentElement) break;
    if (clipsContent(parent)) box = intersect(box, parent.getBoundingClientRect());
  }
  box = intersect(box, { top: 0, left: 0, right: window.innerWidth, bottom: window.innerHeight });

  return box.right > box.left && box.bottom > box.top ? box : null;
}
