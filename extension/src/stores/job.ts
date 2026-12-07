/**
 * Lượt xử lý đang chạy (2026-12-07): chụp → đọc chữ → dịch là MỘT lượt, dù bắt đầu từ nút nào.
 *
 * Các bước con vẫn giữ trạng thái riêng (stores/captureJob, ocr, translation). Store này chỉ thêm
 * phần chung cho trải nghiệm chờ: lượt nào đang chạy, gồm những vùng nào, bắt đầu lúc nào,
 * kết quả lượt vừa xong, và nút Huỷ.
 *
 * Lồng nhau: runTranslate gọi runOcr gọi runCapture. Hàm ngoài cùng mở lượt (beginJob trả id),
 * hàm bên trong thấy đã có lượt → dùng chung id đó (joinJob).
 */
import { create } from 'zustand';

export type JobKind = 'capture' | 'ocr' | 'translate';

export interface ActiveJob {
  id: number;
  kind: JobKind;
  regionIds: readonly string[];
  startedAt: number;
}

export interface FinishedJob {
  id: number;
  kind: JobKind;
  outcome: 'done' | 'error' | 'cancelled';
  message: string;
  elapsedMs: number;
  finishedAt: number;
}

export interface JobState {
  active: ActiveJob | null;
  last: FinishedJob | null;
}

export const useJob = create<JobState>()(() => ({ active: null, last: null }));

let nextId = 1;

/** Mở lượt mới; đã có lượt đang chạy → null (gọi joinJob để dùng chung lượt đó). */
export function beginJob(kind: JobKind, regionIds: readonly string[], now = Date.now()): number | null {
  if (useJob.getState().active !== null) return null;
  const id = nextId++;
  useJob.setState({ active: { id, kind, regionIds: [...regionIds], startedAt: now } });
  return id;
}

/** Mở lượt mới, hoặc dùng chung lượt đang chạy (hàm được gọi lồng bên trong hàm khác). */
export function joinJob(kind: JobKind, regionIds: readonly string[], now = Date.now()): { id: number; owner: boolean } {
  const started = beginJob(kind, regionIds, now);
  if (started !== null) return { id: started, owner: true };
  return { id: useJob.getState().active?.id ?? -1, owner: false };
}

/** Lượt này còn chạy (chưa xong, chưa bị huỷ)? Hết → bỏ kết quả, không ghi gì vào store. */
export function isJobLive(id: number): boolean {
  return useJob.getState().active?.id === id;
}

export function endJob(
  id: number,
  outcome: Exclude<FinishedJob['outcome'], 'cancelled'>,
  message: string,
  now = Date.now(),
): void {
  const { active } = useJob.getState();
  if (active?.id !== id) return; // đã huỷ trước đó
  useJob.setState({
    active: null,
    last: { id, kind: active.kind, outcome, message, elapsedMs: now - active.startedAt, finishedAt: now },
  });
}

/** Báo lỗi ngay khi chưa kịp bắt đầu (vd. không thấy ảnh nào) — panel vẫn hiện lỗi như một lượt. */
export function failJob(kind: JobKind, message: string, now = Date.now()): void {
  const id = beginJob(kind, [], now);
  if (id !== null) endJob(id, 'error', message, now);
}

/** Nút Huỷ: kết thúc lượt ngay. Request đang gửi vẫn chạy nốt ở backend nhưng kết quả bị bỏ. */
export function cancelJob(now = Date.now()): void {
  const { active } = useJob.getState();
  if (active === null) return;
  useJob.setState({
    active: null,
    last: {
      id: active.id,
      kind: active.kind,
      outcome: 'cancelled',
      message: 'Đã huỷ',
      elapsedMs: now - active.startedAt,
      finishedAt: now,
    },
  });
}
