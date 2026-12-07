/**
 * Mô tả tiến trình cho trải nghiệm chờ (2026-12-07) — hàm THUẦN, có unit test.
 *
 * Đọc trạng thái các bước con (chụp / đọc chữ / dịch) → bước đang chạy, chữ hiển thị,
 * tỉ lệ hoàn thành của cả lượt, và lời nhắn khi một bước chờ lâu.
 */
import type { JobKind } from '@/stores/job';

export type ProgressStage = 'capture' | 'ocr' | 'translate';

export const STAGE_LABEL: Record<ProgressStage, string> = {
  capture: 'Chụp',
  ocr: 'Đọc chữ',
  translate: 'Dịch',
};

/** Các bước của từng loại lượt, theo thứ tự. */
export const JOB_STAGES: Record<JobKind, readonly ProgressStage[]> = {
  capture: ['capture'],
  ocr: ['capture', 'ocr'],
  translate: ['capture', 'ocr', 'translate'],
};

type Counted = { kind: 'working'; done: number; total: number } | { kind: string };
type Totaled = { kind: 'working'; total: number } | { kind: string };

export interface ProgressInput {
  kind: JobKind;
  capture: Counted;
  ocr: Counted;
  translate: Totaled;
}

export interface ProgressView {
  stage: ProgressStage;
  /** Vị trí bước đang chạy trong JOB_STAGES[kind] (0-based). */
  stepIndex: number;
  stepCount: number;
  /** Vd. "Đọc chữ 2/5" hoặc "Dịch 3 vùng". */
  label: string;
  /** Tỉ lệ của cả lượt (0–1); null khi bước hiện tại không đo được (một request dịch duy nhất). */
  fraction: number | null;
}

function counted(status: Counted): { done: number; total: number } | null {
  return status.kind === 'working' && 'done' in status ? { done: status.done, total: status.total } : null;
}

/**
 * Bước đang chạy: chụp > đọc chữ > dịch (runOcr chỉ báo "working" SAU khi chụp xong,
 * runTranslate chỉ báo "working" sau khi đọc chữ xong → bước nào đang báo working là bước hiện tại).
 * Chưa bước nào báo (khoảnh khắc chuyển bước) → coi như bước đầu của lượt.
 */
export function describeProgress(input: ProgressInput): ProgressView {
  const stages = JOB_STAGES[input.kind];
  const capture = counted(input.capture);
  const ocr = counted(input.ocr);
  const translateTotal = input.translate.kind === 'working' && 'total' in input.translate ? input.translate.total : null;

  let stage: ProgressStage;
  let part: { done: number; total: number } | null = null;
  if (capture !== null && stages.includes('capture')) {
    stage = 'capture';
    part = capture;
  } else if (ocr !== null && stages.includes('ocr')) {
    stage = 'ocr';
    part = ocr;
  } else if (translateTotal !== null && stages.includes('translate')) {
    stage = 'translate';
  } else {
    stage = stages[0] ?? 'capture';
  }

  const stepIndex = Math.max(0, stages.indexOf(stage));
  const stepCount = stages.length;
  const label =
    stage === 'translate'
      ? `Dịch ${translateTotal ?? ''} vùng`.replace('  ', ' ')
      : part !== null
        ? `${STAGE_LABEL[stage]} ${Math.min(part.done + 1, part.total)}/${part.total}`
        : STAGE_LABEL[stage];
  const within = part !== null && part.total > 0 ? part.done / part.total : null;
  const fraction = within === null ? (stage === 'translate' ? null : stepIndex / stepCount) : (stepIndex + within) / stepCount;
  return { stage, stepIndex, stepCount, label, fraction };
}

/** Lời nhắn khi một bước chờ lâu hơn bình thường; null = chưa cần nhắn. */
export function waitHint(stage: ProgressStage, stageElapsedMs: number): string | null {
  if (stage === 'capture' && stageElapsedMs > 5000) return 'Đang cuộn trang để chụp từng vùng…';
  if (stage === 'ocr' && stageElapsedMs > 6000)
    return 'Lần đầu đọc một ngôn ngữ, backend cần vài giây nạp model OCR. Ảnh lớn cũng đọc lâu hơn.';
  if (stage === 'translate' && stageElapsedMs > 8000)
    return 'AI đang dịch… Groq quá tải thì backend tự chuyển sang Gemini.';
  return null;
}

/** 4200 → "4,2 s"; 65000 → "1 phút 5 s". */
export function formatElapsed(ms: number): string {
  const seconds = Math.max(0, ms) / 1000;
  if (seconds < 10) return `${seconds.toFixed(1).replace('.', ',')} s`;
  if (seconds < 60) return `${Math.floor(seconds)} s`;
  const minutes = Math.floor(seconds / 60);
  return `${minutes} phút ${Math.floor(seconds - minutes * 60)} s`;
}

export type RegionStage = 'capture' | 'ocr' | 'translate';

/**
 * Vùng đang ở bước nào trong lượt (để vẽ nhãn "Đang đọc chữ…" ngay trên ảnh).
 * null = vùng đã xong phần việc của lượt (hoặc không thuộc lượt).
 */
export function regionStage(
  kind: JobKind,
  region: { hasCapture: boolean; hasOcr: boolean; hasTranslation: boolean },
): RegionStage | null {
  if (!region.hasCapture) return 'capture';
  if (kind === 'capture') return null;
  if (!region.hasOcr) return 'ocr';
  if (kind === 'ocr') return null;
  return region.hasTranslation ? null : 'translate';
}

export const REGION_STAGE_LABEL: Record<RegionStage, string> = {
  capture: 'Đang chụp…',
  ocr: 'Đang đọc chữ…',
  translate: 'Đang dịch…',
};
