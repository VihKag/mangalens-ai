/**
 * Chế độ khoanh vùng (Phase 3.1): nhấn chuột trên ảnh truyện → kéo → thả = một vùng.
 *
 * Luồng một lần kéo:
 *   pointerdown trên ảnh ─► ghi nhớ ảnh + điểm bắt đầu, tạo "draft"
 *   pointermove         ─► cập nhật draft (tối đa 1 lần/frame), kẹp trong khung ảnh
 *   pointerup           ─► draft đủ lớn → lưu thành vùng; quá nhỏ (click nhầm) → bỏ
 *   Esc                 ─► đang kéo: huỷ draft; không kéo: thoát chế độ
 *
 * Giống chế độ chọn ảnh: listener ở pha CAPTURE trên window để chặn sự kiện
 * trước khi tới handler của trang (link "trang sau", kéo-thả ảnh, bôi đen chữ).
 */
import { getImageElement } from '@/features/image-detection/imageRegistry';
import { findImageAt, type HitTestOptions } from '@/features/image-selection/hitTest';
import { nextRegionId, useRegions } from '@/stores/regions';

/** Vùng nhỏ hơn thế này (CSS px, mỗi cạnh) coi như click nhầm, không lưu. */
const MIN_REGION_SIDE_PX = 10;

interface DragState {
  imageId: string;
  regionId: string;
  /** Điểm bắt đầu, toạ độ tương đối 0–1 so với ảnh. */
  startX: number;
  startY: number;
}

const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/** Đổi toạ độ chuột (clientX/Y) sang toạ độ tương đối 0–1 của ảnh, kẹp trong ảnh. */
function toImageRelative(clientX: number, clientY: number, image: HTMLImageElement): { x: number; y: number } {
  const rect = image.getBoundingClientRect();
  return {
    x: clamp01((clientX - rect.left) / rect.width),
    y: clamp01((clientY - rect.top) / rect.height),
  };
}

/** Bật chế độ khoanh vùng. Trả về hàm tắt (gỡ mọi listener). */
export function startRegionMode(options: HitTestOptions): () => void {
  const store = useRegions;
  let drag: DragState | null = null;
  let frame: number | null = null;
  let lastX = 0;
  let lastY = 0;
  /** Sau khi thả chuột, trình duyệt bắn thêm 1 `click` → chặn nó để link của trang không chạy. */
  let suppressNextClick = false;

  const updateDraft = (): void => {
    if (drag === null) return;
    const image = getImageElement(drag.imageId);
    if (image === undefined) return;
    const end = toImageRelative(lastX, lastY, image);
    store.getState().setDraft({
      id: drag.regionId,
      imageId: drag.imageId,
      x: Math.min(drag.startX, end.x),
      y: Math.min(drag.startY, end.y),
      width: Math.abs(end.x - drag.startX),
      height: Math.abs(end.y - drag.startY),
    });
  };

  const finishDrag = (): void => {
    if (drag === null) return;
    if (frame !== null) {
      cancelAnimationFrame(frame);
      frame = null;
    }
    updateDraft(); // dùng vị trí thả chuột chính xác
    const { draft } = store.getState();
    const image = getImageElement(drag.imageId);
    drag = null;
    if (draft === null || image === undefined) return;

    const rect = image.getBoundingClientRect();
    const isBigEnough =
      draft.width * rect.width >= MIN_REGION_SIDE_PX && draft.height * rect.height >= MIN_REGION_SIDE_PX;
    if (isBigEnough) store.getState().commitDraft();
    else store.getState().setDraft(null);
  };

  const block = (event: Event): void => {
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  const onPointerDown = (event: PointerEvent): void => {
    // Lần nhấn mới → bỏ cờ cũ (phòng trường hợp lần kéo trước không sinh ra `click`).
    suppressNextClick = false;
    if (event.button !== 0) return;
    const imageId = findImageAt(event.clientX, event.clientY, options);
    if (imageId === null) return; // ngoài ảnh truyện → để trang xử lý bình thường
    const image = getImageElement(imageId);
    if (image === undefined) return;

    block(event); // chặn bôi đen chữ, kéo ảnh, handler của trang
    const start = toImageRelative(event.clientX, event.clientY, image);
    drag = { imageId, regionId: nextRegionId(), startX: start.x, startY: start.y };
    lastX = event.clientX;
    lastY = event.clientY;
    suppressNextClick = true;
    updateDraft();
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (drag === null) return;
    // Thả chuột ở NGOÀI cửa sổ trình duyệt → không nhận được pointerup.
    // Lần di chuột kế tiếp mà không còn nút nào được giữ → coi như đã thả.
    if (event.buttons === 0) {
      finishDrag();
      return;
    }
    block(event);
    lastX = event.clientX;
    lastY = event.clientY;
    if (frame !== null) return;
    frame = requestAnimationFrame(() => {
      frame = null;
      updateDraft();
    });
  };

  const onPointerUp = (event: PointerEvent): void => {
    if (drag === null) return;
    block(event);
    lastX = event.clientX;
    lastY = event.clientY;
    finishDrag();
  };

  /** mousedown/mouseup/click trên ảnh: chặn để link của trang không chạy khi đang khoanh vùng. */
  const onMouseAction = (event: MouseEvent): void => {
    if (event.type === 'click' && suppressNextClick) {
      suppressNextClick = false;
      block(event);
      return;
    }
    if (event.button !== 0) return;
    if (findImageAt(event.clientX, event.clientY, options) !== null) block(event);
  };

  const onDragStart = (event: DragEvent): void => {
    if (findImageAt(event.clientX, event.clientY, options) !== null) event.preventDefault();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.key !== 'Escape') return;
    block(event);
    // Esc ưu tiên: đóng ảnh xem lớn → huỷ vùng đang kéo → thoát chế độ.
    if (store.getState().previewRegionId !== null) {
      store.getState().setPreview(null);
    } else if (drag !== null) {
      drag = null;
      store.getState().setDraft(null); // Esc lần 1: huỷ vùng đang kéo
    } else {
      store.getState().stopDrawing(); // Esc khi không kéo: thoát chế độ
    }
  };

  const mouseEvents = ['mousedown', 'mouseup', 'click'] as const;
  window.addEventListener('pointerdown', onPointerDown, true);
  window.addEventListener('pointermove', onPointerMove, true);
  window.addEventListener('pointerup', onPointerUp, true);
  for (const type of mouseEvents) window.addEventListener(type, onMouseAction, true);
  window.addEventListener('dragstart', onDragStart, true);
  window.addEventListener('keydown', onKeyDown, true);

  return () => {
    window.removeEventListener('pointerdown', onPointerDown, true);
    window.removeEventListener('pointermove', onPointerMove, true);
    window.removeEventListener('pointerup', onPointerUp, true);
    for (const type of mouseEvents) window.removeEventListener(type, onMouseAction, true);
    window.removeEventListener('dragstart', onDragStart, true);
    window.removeEventListener('keydown', onKeyDown, true);
    if (frame !== null) cancelAnimationFrame(frame);
    store.getState().setDraft(null);
  };
}
