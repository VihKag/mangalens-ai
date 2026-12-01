import { useCallback, useEffect, useRef } from 'react';

import { logScanResult } from '@/features/image-detection/scanImages';
import { createVisibilityTracker } from '@/features/image-detection/trackVisibility';
import { watchImages, type ImageWatcher } from '@/features/image-detection/watchImages';
import { useImageScanStore } from '@/stores/imageScan';
import { useImageSelection } from '@/stores/imageSelection';
import { useRegions } from '@/stores/regions';

/**
 * Bật watcher + visibility tracker khi panel mount, tắt khi panel unmount (user bấm ✕).
 * → Đóng panel thì MangaLens không còn tốn CPU theo dõi trang.
 *
 * Kết quả được ghi vào store `useImageScanStore` (đọc được cả ngoài React).
 * Hook chỉ trả về hàm quét lại thủ công.
 */
export function useImageScan() {
  // useRef: giữ watcher qua các lần render mà không gây render lại.
  const watcherRef = useRef<ImageWatcher | null>(null);

  useEffect(() => {
    const scanStore = useImageScanStore.getState();
    const tracker = createVisibilityTracker(scanStore.setVisibleIds);
    let totalMs = 0;
    let maxMs = 0;

    const watcher = watchImages((result, info) => {
      logScanResult(result, info);
      const ids = result.images.map((image) => image.id);
      tracker.sync(ids);
      // Báo cho store chọn ảnh: chỉ ảnh truyện mới chọn được; ảnh đã biến mất thì bỏ chọn.
      useImageSelection.getState().setDetected(ids);
      // Vùng khoanh trên ảnh đã biến mất → xoá vùng.
      useRegions.getState().pruneRegions(new Set(ids));

      totalMs += result.durationMs;
      maxMs = Math.max(maxMs, result.durationMs);
      scanStore.setScan(result, info, {
        lastMs: result.durationMs,
        avgMs: Math.round((totalMs / info.scanCount) * 10) / 10,
        maxMs,
      });
    });
    watcherRef.current = watcher;

    return () => {
      watcher.stop();
      tracker.stop();
      watcherRef.current = null;
      scanStore.reset(); // panel đóng → số liệu cũ không còn được cập nhật, xoá đi
    };
  }, []);

  return { rescanNow: useCallback(() => watcherRef.current?.rescanNow(), []) };
}
