/**
 * Trạng thái của lượt chụp đang chạy / vừa xong (Phase 3.6).
 *
 * Trước đây nằm trong React state của RegionList → chỉ nút "Chụp tất cả" dùng được.
 * Từ 3.6, phím tắt (code thường, ngoài React) cũng chụp được → chuyển sang store.
 */
import { create } from 'zustand';

export type CaptureJobStatus =
  | { kind: 'idle' }
  | { kind: 'working'; done: number; total: number }
  | { kind: 'done'; ok: number; failed: number; screenshots: number };

export interface CaptureJobState {
  status: CaptureJobStatus;
  /** Lỗi theo id vùng của lần chụp gần nhất. */
  errors: Record<string, string>;
  setStatus: (status: CaptureJobStatus) => void;
  /** Ghi lỗi mới cho các vùng vừa chụp (xoá lỗi cũ của chính các vùng đó). */
  setErrors: (regionIds: readonly string[], errors: ReadonlyMap<string, string>) => void;
}

export const useCaptureJob = create<CaptureJobState>()((set) => ({
  status: { kind: 'idle' },
  errors: {},
  setStatus: (status) => set({ status }),
  setErrors: (regionIds, errors) =>
    set((state) => {
      const next = { ...state.errors };
      for (const id of regionIds) delete next[id];
      for (const [id, message] of errors) next[id] = message;
      return { errors: next };
    }),
}));
