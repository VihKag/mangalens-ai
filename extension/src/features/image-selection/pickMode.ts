/**
 * Chế độ chọn ảnh (Phase 2.4): rê chuột → tô viền ảnh dưới con trỏ, click → chọn/bỏ chọn.
 *
 * Đây là code DOM thuần (không phải React) — đọc/ghi state qua store Zustand.
 *
 * Hai kỹ thuật chính:
 *  1. document.elementsFromPoint(x, y): trả về MỌI phần tử nằm dưới điểm (x, y),
 *     từ trên xuống. Nhiều trang truyện phủ một lớp <div> trong suốt lên ảnh để
 *     chống lưu ảnh → event.target là cái <div> đó, không phải <img>. Duyệt cả
 *     "chồng" phần tử mới tìm được ảnh thật.
 *  2. Listener ở pha CAPTURE trên window: chạy TRƯỚC handler của trang (gắn trên
 *     phần tử). Khi click trúng ảnh, ta preventDefault + stopImmediatePropagation
 *     → link "sang trang sau" của trang web không bị kích hoạt trong lúc đang chọn.
 */
import { useImageSelection } from '@/stores/imageSelection';

import { findImageAt, type HitTestOptions } from './hitTest';

export type PickModeOptions = HitTestOptions;

/** Bật chế độ chọn. Trả về hàm tắt (gỡ mọi listener). */
export function startPickMode(options: PickModeOptions): () => void {
  const store = useImageSelection;
  let frame: number | null = null;
  let lastX = -1;
  let lastY = -1;

  // Cập nhật ảnh đang hover tối đa 1 lần/frame (mousemove có thể bắn > 100 lần/giây).
  const scheduleHoverUpdate = (): void => {
    if (frame !== null || lastX < 0) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      store.getState().setHovered(findImageAt(lastX, lastY, options));
    });
  };

  const onMouseMove = (event: MouseEvent): void => {
    lastX = event.clientX;
    lastY = event.clientY;
    scheduleHoverUpdate();
  };

  // Cuộn trang mà chuột đứng yên → ảnh dưới con trỏ vẫn thay đổi.
  const onScroll = (): void => scheduleHoverUpdate();

  /** Chặn thao tác chuột trái trên ảnh; riêng `click` thì chọn/bỏ chọn ảnh. */
  const onPointerAction = (event: MouseEvent): void => {
    if (event.button !== 0) return;
    const id = findImageAt(event.clientX, event.clientY, options);
    if (id === null) return; // không trúng ảnh truyện → để trang xử lý bình thường
    event.preventDefault();
    event.stopImmediatePropagation();
    if (event.type === 'click') store.getState().toggleSelected(id);
  };

  // Kéo ảnh (drag) trong lúc chọn sẽ kích hoạt kéo-thả của trình duyệt → chặn.
  const onDragStart = (event: DragEvent): void => {
    if (findImageAt(event.clientX, event.clientY, options) !== null) event.preventDefault();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopImmediatePropagation();
    store.getState().stopPicking();
  };

  const pointerEvents = ['pointerdown', 'mousedown', 'mouseup', 'click'] as const;
  window.addEventListener('mousemove', onMouseMove, true);
  window.addEventListener('scroll', onScroll, { capture: true, passive: true });
  for (const type of pointerEvents) window.addEventListener(type, onPointerAction, true);
  window.addEventListener('dragstart', onDragStart, true);
  window.addEventListener('keydown', onKeyDown, true);

  return () => {
    window.removeEventListener('mousemove', onMouseMove, true);
    window.removeEventListener('scroll', onScroll, true);
    for (const type of pointerEvents) window.removeEventListener(type, onPointerAction, true);
    window.removeEventListener('dragstart', onDragStart, true);
    window.removeEventListener('keydown', onKeyDown, true);
    if (frame !== null) cancelAnimationFrame(frame);
    store.getState().setHovered(null);
  };
}
