/**
 * Trả lời message `content:getImageStats` từ popup.
 *
 * - Panel đang mở: watcher đang chạy → đọc số liệu mới nhất từ store (không tốn gì).
 * - Panel đã đóng: watcher đã dừng, store đã bị xoá → quét MỘT lần ngay bây giờ để
 *   có số liệu đúng. Không theo dõi tiếp → không biết ảnh nào đang hiển thị (visible = null).
 */
import { scanImages } from '@/features/image-detection/scanImages';
import type { PageImageStats } from '@/messaging/protocol';
import { useImageScanStore } from '@/stores/imageScan';
import { useImageSelection } from '@/stores/imageSelection';

export function getPageImageStats(panelOpen: boolean): PageImageStats {
  const selection = useImageSelection.getState();
  const scan = useImageScanStore.getState();

  if (panelOpen && scan.result !== null) {
    return {
      panelOpen,
      detected: scan.result.images.length,
      skipped: scan.result.skipped.length,
      selected: selection.selectedIds.length,
      visible: scan.visibleIds.size,
      isPicking: selection.isPicking,
    };
  }

  const fresh = scanImages();
  const freshIds = new Set(fresh.images.map((image) => image.id));
  return {
    panelOpen,
    detected: fresh.images.length,
    skipped: fresh.skipped.length,
    // Chỉ đếm ảnh đã chọn mà vẫn còn trên trang.
    selected: selection.selectedIds.filter((id) => freshIds.has(id)).length,
    visible: null,
    isPicking: false, // panel đóng → chế độ chọn đã tắt
  };
}
