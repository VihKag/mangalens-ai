import { useCallback, useEffect, useRef, useState } from 'react';

import { logScanResult } from '@/features/image-detection/scanImages';
import type { ScanInfo, ScanResult } from '@/features/image-detection/types';
import { watchImages, type ImageWatcher } from '@/features/image-detection/watchImages';

/**
 * Bật watcher khi panel mount, tắt khi panel unmount (user bấm ✕).
 * → Đóng panel thì MangaLens không còn tốn CPU theo dõi trang.
 */
export function useImageScan() {
  const [result, setResult] = useState<ScanResult | null>(null);
  const [info, setInfo] = useState<ScanInfo | null>(null);
  // useRef: giữ watcher qua các lần render mà không gây render lại.
  const watcherRef = useRef<ImageWatcher | null>(null);

  useEffect(() => {
    const watcher = watchImages((nextResult, nextInfo) => {
      logScanResult(nextResult, nextInfo);
      setResult(nextResult);
      setInfo(nextInfo);
    });
    watcherRef.current = watcher;
    return () => {
      watcher.stop();
      watcherRef.current = null;
    };
  }, []);

  const rescanNow = useCallback(() => watcherRef.current?.rescanNow(), []);

  return { result, info, rescanNow };
}
