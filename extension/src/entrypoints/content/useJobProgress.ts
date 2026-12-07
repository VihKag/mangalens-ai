import { useEffect, useRef, useState } from 'react';

import { describeProgress, waitHint, type ProgressStage, type ProgressView } from '@/features/progress/progress';
import { useCaptureJob } from '@/stores/captureJob';
import { useInpaint } from '@/stores/inpaint';
import { useJob, type ActiveJob, type FinishedJob } from '@/stores/job';
import { useOcr } from '@/stores/ocr';
import { useTranslation } from '@/stores/translation';

/** Date.now() cập nhật mỗi `intervalMs` khi `enabled` (đồng hồ đếm giây lúc chờ). */
export function useNow(enabled: boolean, intervalMs = 500): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [enabled, intervalMs]);
  return now;
}

export interface JobProgress {
  active: ActiveJob | null;
  last: FinishedJob | null;
  view: ProgressView | null;
  elapsedMs: number;
  hint: string | null;
  /** Số vùng đang chờ xoá chữ gốc (chế độ "Trong ảnh", chạy nền sau khi đọc chữ). */
  inpaintPending: number;
}

/** Gom trạng thái lượt đang chạy cho panel đầy đủ và panel thu nhỏ. */
export function useJobProgress(): JobProgress {
  const active = useJob((state) => state.active);
  const last = useJob((state) => state.last);
  const capture = useCaptureJob((state) => state.status);
  const ocr = useOcr((state) => state.status);
  const translate = useTranslation((state) => state.status);
  const inpaintPending = useInpaint((state) => Object.keys(state.pending).length);
  const now = useNow(active !== null);

  const view = active === null ? null : describeProgress({ kind: active.kind, capture, ocr, translate });

  // Bước đổi → ghi lại lúc bắt đầu bước, để nhắn "chờ lâu" theo thời gian của RIÊNG bước đó.
  const stageStart = useRef<{ jobId: number; stage: ProgressStage; since: number } | null>(null);
  if (active !== null && view !== null) {
    const current = stageStart.current;
    if (current === null || current.jobId !== active.id || current.stage !== view.stage) {
      stageStart.current = { jobId: active.id, stage: view.stage, since: Date.now() };
    }
  }
  const stageElapsed = stageStart.current === null ? 0 : now - stageStart.current.since;

  return {
    active,
    last,
    view,
    elapsedMs: active === null ? 0 : Math.max(0, now - active.startedAt),
    hint: view === null ? null : waitHint(view.stage, stageElapsed),
    inpaintPending,
  };
}
