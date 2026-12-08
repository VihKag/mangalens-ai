import { useEffect } from 'react';

import { useImageScanStore } from '@/stores/imageScan';
import { useImageSelection } from '@/stores/imageSelection';
import { useJob } from '@/stores/job';

import { armPrefetch, schedulePrefetch, stopPrefetch } from './prefetch';

/**
 * Nối "dịch trước" (prefetch.ts) vào vòng đời panel: lượt dịch đầu tiên xong → bật; ảnh vào/ra
 * màn hình, cuộn, quét thấy ảnh mới → xếp lịch dịch tiếp; panel đóng → dừng.
 */
export function usePrefetchTriggers(): void {
  useEffect(() => {
    const unsubscribeJob = useJob.subscribe((state, previous) => {
      const last = state.last;
      if (last !== null && last !== previous.last && last.kind === 'translate' && last.outcome === 'done') armPrefetch();
    });
    const unsubscribeVisible = useImageScanStore.subscribe((state, previous) => {
      if (state.visibleIds !== previous.visibleIds) schedulePrefetch();
    });
    const unsubscribeDetected = useImageSelection.subscribe((state, previous) => {
      if (state.detectedIds !== previous.detectedIds) schedulePrefetch();
    });
    const onScroll = () => schedulePrefetch();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      unsubscribeJob();
      unsubscribeVisible();
      unsubscribeDetected();
      window.removeEventListener('scroll', onScroll);
      stopPrefetch();
    };
  }, []);
}
