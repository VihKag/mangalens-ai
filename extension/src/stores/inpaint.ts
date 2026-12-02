/**
 * Ảnh đã xoá chữ gốc theo từng vùng (Phase 8.2).
 *
 * Giống stores/ocr.ts (D29): kết quả (và cả lỗi) gắn với `capturedAt` của ảnh chụp đã dùng.
 * Vùng bị chụp lại → kết quả cũ hết hiệu lực, lỗi cũ không còn chặn → tự xoá chữ lại.
 */
import { create } from 'zustand';

import type { InpaintResult } from '@/messaging/protocol';
import type { RegionCapture } from '@/stores/regions';

export interface RegionInpaint {
  result: InpaintResult;
  capturedAt: number;
}

export interface InpaintState {
  results: Record<string, RegionInpaint>;
  errors: Record<string, { message: string; capturedAt: number }>;
  /** Vùng đang chờ / đang xoá chữ: id → capturedAt của ảnh đang xử lý. */
  pending: Record<string, number>;
  setPending: (regionId: string, capturedAt: number | null) => void;
  setResult: (regionId: string, entry: RegionInpaint) => void;
  setError: (regionId: string, message: string, capturedAt: number) => void;
}

function without<T>(record: Record<string, T>, key: string): Record<string, T> {
  const { [key]: _removed, ...rest } = record;
  return rest;
}

export const useInpaint = create<InpaintState>()((set) => ({
  results: {},
  errors: {},
  pending: {},
  setPending: (regionId, capturedAt) =>
    set((state) => ({
      pending: capturedAt === null ? without(state.pending, regionId) : { ...state.pending, [regionId]: capturedAt },
    })),
  setResult: (regionId, entry) =>
    set((state) => ({ results: { ...state.results, [regionId]: entry }, errors: without(state.errors, regionId) })),
  setError: (regionId, message, capturedAt) =>
    set((state) => ({ errors: { ...state.errors, [regionId]: { message, capturedAt } } })),
}));

/** Ảnh đã xoá chữ còn khớp ảnh chụp hiện tại của vùng không. */
export function freshInpaint(
  entry: RegionInpaint | undefined,
  capture: RegionCapture | undefined,
): RegionInpaint | undefined {
  if (entry === undefined || capture === undefined) return undefined;
  return entry.capturedAt === capture.capturedAt ? entry : undefined;
}

/** Vùng này có cần gửi đi xoá chữ không (chưa có kết quả mới, không đang chờ, chưa lỗi với ảnh này). */
export function needsInpaint(state: Pick<InpaintState, 'results' | 'errors' | 'pending'>, regionId: string, capturedAt: number): boolean {
  if (state.results[regionId]?.capturedAt === capturedAt) return false;
  if (state.pending[regionId] === capturedAt) return false;
  if (state.errors[regionId]?.capturedAt === capturedAt) return false;
  return true;
}
