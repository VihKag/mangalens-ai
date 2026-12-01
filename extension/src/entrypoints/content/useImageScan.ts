import { useCallback, useEffect, useRef, useState } from 'react';

import { logScanResult } from '@/features/image-detection/scanImages';
import { createVisibilityTracker } from '@/features/image-detection/trackVisibility';
import type { ScanInfo, ScanResult } from '@/features/image-detection/types';
import { watchImages, type ImageWatcher } from '@/features/image-detection/watchImages';
import { useImageSelection } from '@/stores/imageSelection';

/** Thống kê thời gian quét — để biết scanner có đủ nhanh trên trang nhiều ảnh không. */
export interface ScanStats {
  lastMs: number;
  avgMs: number;
  maxMs: number;
}

/**
 * Bật watcher + visibility tracker khi panel mount, tắt khi panel unmount (user bấm ✕).
 * → Đóng panel thì MangaLens không còn tốn CPU theo dõi trang.
 */
export function useImageScan() {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [info, setInfo] = useState<ScanInfo | null>(null);
  const [stats, setStats] = useState<ScanStats | null>(null);
  const [visibleIds, setVisibleIds] = useState<ReadonlySet<string>>(new Set());
  // useRef: giữ giá trị qua các lần render mà không gây render lại.
  const watcherRef = useRef<ImageWatcher | null>(null);

  useEffect(() => {
    const tracker = createVisibilityTracker(setVisibleIds);
    let totalMs = 0;
    let maxMs = 0;

    const watcher = watchImages((nextResult, nextInfo) => {
      logScanResult(nextResult, nextInfo);
      const ids = nextResult.images.map((image) => image.id);
      tracker.sync(ids);
      // Báo cho store chọn ảnh: chỉ ảnh truyện mới chọn được; ảnh đã biến mất thì bỏ chọn.
      useImageSelection.getState().setDetected(ids);

      totalMs += nextResult.durationMs;
      maxMs = Math.max(maxMs, nextResult.durationMs);
      setStats({
        lastMs: nextResult.durationMs,
        avgMs: Math.round((totalMs / nextInfo.scanCount) * 10) / 10,
        maxMs,
      });
      setResult(nextResult);
      setInfo(nextInfo);
    });
    watcherRef.current = watcher;

    return () => {
      watcher.stop();
      tracker.stop();
      watcherRef.current = null;
    };
  }, []);

  const rescanNow = useCallback(() => watcherRef.current?.rescanNow(), []);

  return { result, info, stats, visibleIds, rescanNow };
}
