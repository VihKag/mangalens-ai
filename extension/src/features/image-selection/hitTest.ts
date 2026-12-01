/**
 * Tìm ảnh truyện nằm dưới một điểm trên màn hình.
 * Dùng chung cho chế độ chọn ảnh (2.4) và chế độ khoanh vùng (3.1).
 *
 * document.elementsFromPoint(x, y) trả về MỌI phần tử dưới điểm (x, y), từ trên
 * xuống. Nhiều trang truyện phủ <div> trong suốt lên ảnh để chống lưu → duyệt cả
 * "chồng" phần tử mới tìm được <img> thật.
 */
import { peekImageId } from '@/features/image-detection/imageRegistry';
import { useImageSelection } from '@/stores/imageSelection';

export interface HitTestOptions {
  /** Phần tử này có phải UI của MangaLens không (panel nằm trên ảnh thì bỏ qua). */
  isOwnUi: (element: Element) => boolean;
}

/** Id ảnh truyện (đã phát hiện) dưới điểm (x, y); null nếu không có hoặc chuột đang ở trên panel. */
export function findImageAt(x: number, y: number, options: HitTestOptions): string | null {
  const stack = document.elementsFromPoint(x, y);
  const top = stack[0];
  if (top !== undefined && options.isOwnUi(top)) return null;

  const { detectedIds } = useImageSelection.getState();
  for (const element of stack) {
    if (!(element instanceof HTMLImageElement)) continue;
    const id = peekImageId(element);
    if (id !== undefined && detectedIds.has(id)) return id;
  }
  return null;
}
