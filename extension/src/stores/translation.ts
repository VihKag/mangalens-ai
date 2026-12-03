/**
 * Bản dịch theo từng vùng (Phase 6).
 *
 * Bản dịch gắn với CHỮ GỐC đã dùng (`sourceText`). User sửa chữ OCR, hoặc OCR lại ra chữ
 * khác → bản dịch cũ không còn khớp → freshTranslation() bỏ qua (giống freshOcr ở Phase 4).
 */
import { create } from 'zustand';

import type { TargetLang } from '@/messaging/protocol';

export interface RegionTranslation {
  translation: string;
  sourceText: string;
  provider: string;
  fromCache: boolean;
  /** Ngôn ngữ của bản dịch (2026-12-03); thiếu = 'vi'. */
  targetLang?: TargetLang;
}

export type TranslateJobStatus =
  | { kind: 'idle' }
  | { kind: 'working'; total: number }
  | { kind: 'done'; ok: number; failed: number; provider: string }
  | { kind: 'error'; message: string };

export interface TranslationState {
  results: Record<string, RegionTranslation>;
  /** Bản dịch user sửa tay. */
  edits: Record<string, string>;
  status: TranslateJobStatus;
  /** Hiện bản dịch trên trang (Phase 7) — tắt để xem lại chữ gốc. */
  overlayVisible: boolean;
  setOverlayVisible: (visible: boolean) => void;
  setResult: (regionId: string, result: RegionTranslation) => void;
  setEdit: (regionId: string, text: string | null) => void;
  setStatus: (status: TranslateJobStatus) => void;
}

export const useTranslation = create<TranslationState>()((set) => ({
  results: {},
  edits: {},
  status: { kind: 'idle' },
  overlayVisible: true,
  setOverlayVisible: (overlayVisible) => set({ overlayVisible }),
  setResult: (regionId, result) =>
    set((state) => {
      const { [regionId]: _oldEdit, ...edits } = state.edits;
      return { results: { ...state.results, [regionId]: result }, edits };
    }),
  setEdit: (regionId, text) =>
    set((state) => {
      const { [regionId]: _old, ...edits } = state.edits;
      return { edits: text === null ? edits : { ...edits, [regionId]: text } };
    }),
  setStatus: (status) => set({ status }),
}));

/** Bản dịch còn khớp chữ gốc hiện tại VÀ ngôn ngữ đích đang chọn (đổi đích → bản cũ ẩn, dịch lại). */
export function freshTranslation(
  entry: RegionTranslation | undefined,
  currentSourceText: string | undefined,
  targetLang: TargetLang = 'vi',
): RegionTranslation | undefined {
  if (entry === undefined || currentSourceText === undefined) return undefined;
  if ((entry.targetLang ?? 'vi') !== targetLang) return undefined;
  return entry.sourceText === currentSourceText ? entry : undefined;
}
