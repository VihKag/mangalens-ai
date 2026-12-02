/**
 * Kết quả OCR theo từng vùng (Phase 4.4).
 *
 * Kết quả gắn với ẢNH CHỤP cụ thể (qua `capturedAt`). Khi vùng bị di chuyển / đổi cỡ,
 * ảnh chụp cũ bị xoá (stores/regions.ts) → kết quả OCR của ảnh cũ cũng phải coi là hết hạn.
 * Thay vì để store vùng phải gọi sang store OCR (2 store phụ thuộc lẫn nhau), ta lưu
 * `capturedAt` và so khi đọc: khác nhau → cũ, bỏ qua (hàm freshOcr bên dưới).
 */
import { create } from 'zustand';

import type { OcrResult, SourceLang } from '@/messaging/protocol';
import type { RegionCapture } from '@/stores/regions';

export interface RegionOcr {
  result: OcrResult;
  lang: SourceLang;
  /** capturedAt của ảnh chụp đã dùng để OCR. */
  capturedAt: number;
}

export type OcrJobStatus =
  | { kind: 'idle' }
  | { kind: 'working'; done: number; total: number }
  | { kind: 'done'; ok: number; failed: number };

export interface OcrState {
  results: Record<string, RegionOcr>;
  /** Chữ user đã sửa tay (theo id vùng). Có kết quả OCR mới → bản sửa cũ bị bỏ. */
  edits: Record<string, string>;
  errors: Record<string, string>;
  status: OcrJobStatus;
  setResult: (regionId: string, ocr: RegionOcr) => void;
  setError: (regionId: string, message: string | null) => void;
  setStatus: (status: OcrJobStatus) => void;
  setEdit: (regionId: string, text: string | null) => void;
}

export const useOcr = create<OcrState>()((set) => ({
  results: {},
  edits: {},
  errors: {},
  status: { kind: 'idle' },
  setResult: (regionId, ocr) =>
    set((state) => {
      const { [regionId]: _oldError, ...errors } = state.errors;
      const { [regionId]: _oldEdit, ...edits } = state.edits;
      return { results: { ...state.results, [regionId]: ocr }, errors, edits };
    }),
  setError: (regionId, message) =>
    set((state) => {
      const { [regionId]: _old, ...errors } = state.errors;
      return { errors: message === null ? errors : { ...errors, [regionId]: message } };
    }),
  setStatus: (status) => set({ status }),
  setEdit: (regionId, text) =>
    set((state) => {
      const { [regionId]: _old, ...edits } = state.edits;
      return { edits: text === null ? edits : { ...edits, [regionId]: text } };
    }),
}));

/** Trung bình độ tin cậy các dòng (0–1); null nếu không đọc được dòng nào. */
export function averageScore(ocr: RegionOcr): number | null {
  const { lines } = ocr.result;
  if (lines.length === 0) return null;
  return lines.reduce((sum, line) => sum + line.score, 0) / lines.length;
}

/** Kết quả OCR còn đúng với ảnh chụp hiện tại của vùng không; trả về undefined nếu cũ/không có. */
export function freshOcr(ocr: RegionOcr | undefined, capture: RegionCapture | undefined): RegionOcr | undefined {
  if (ocr === undefined || capture === undefined) return undefined;
  return ocr.capturedAt === capture.capturedAt ? ocr : undefined;
}
