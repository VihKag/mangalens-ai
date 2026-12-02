/**
 * Xoá chữ gốc (Phase 8.2): gửi ảnh chụp + khung dòng OCR của vùng qua bg:inpaint.
 *
 * Gọi tự động từ TranslationOverlay khi đang ở chế độ "Trong ảnh" — user không phải bấm gì.
 * Hàng đợi tuần tự (mỗi lúc 1 ảnh): backend xử lý ảnh nhanh, gửi dồn cũng không lợi gì
 * mà còn tranh luồng với OCR.
 */
import { sendToBackground } from '@/messaging/core';
import type { PixelBox } from '@/messaging/protocol';
import { needsInpaint, useInpaint } from '@/stores/inpaint';
import { useRegions, type RegionCapture } from '@/stores/regions';

export interface InpaintJob {
  regionId: string;
  capture: RegionCapture;
  /** Khung các dòng OCR đọc từ CHÍNH ảnh chụp này. */
  boxes: PixelBox[];
}

let queue: Promise<void> = Promise.resolve();

/** Thêm các vùng chưa xoá chữ vào hàng đợi (vùng đã có kết quả / đang chờ / đã lỗi với ảnh này → bỏ qua). */
export function requestInpaint(jobs: readonly InpaintJob[]): void {
  for (const job of jobs) {
    const state = useInpaint.getState();
    if (job.boxes.length === 0 || !needsInpaint(state, job.regionId, job.capture.capturedAt)) continue;
    state.setPending(job.regionId, job.capture.capturedAt);
    queue = queue.then(() => runJob(job));
  }
}

async function runJob({ regionId, capture, boxes }: InpaintJob): Promise<void> {
  const store = useInpaint.getState();
  try {
    // Trong lúc chờ, vùng có thể đã bị chụp lại / xoá → ảnh này không còn dùng nữa.
    if (useRegions.getState().captures[regionId]?.capturedAt !== capture.capturedAt) return;
    const result = await sendToBackground('bg:inpaint', { dataUrl: capture.dataUrl, boxes });
    store.setResult(regionId, { result, capturedAt: capture.capturedAt });
  } catch (err: unknown) {
    store.setError(regionId, err instanceof Error ? err.message : String(err), capture.capturedAt);
  } finally {
    if (useInpaint.getState().pending[regionId] === capture.capturedAt) store.setPending(regionId, null);
  }
}
