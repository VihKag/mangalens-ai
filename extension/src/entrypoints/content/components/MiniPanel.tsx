import { useEffect, useState } from 'react';

import { formatElapsed } from '@/features/progress/progress';

import { translateVisibleImages } from '../imageActions';
import { cancelCurrentJob } from '../jobActions';
import { useJobProgress } from '../useJobProgress';
import { Spinner } from './JobProgress';

/** Kết quả lượt vừa xong hiện trên viên thuốc bao lâu rồi trở về "MangaLens". */
const RESULT_VISIBLE_MS = 8000;
const RING_RADIUS = 15;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

interface MiniPanelProps {
  onExpand: () => void;
}

/** Logo ML có vòng tiến trình bao quanh (đầy dần theo %; không đo được → cung xoay). */
function ProgressRing({ fraction, isWorking }: { fraction: number | null; isWorking: boolean }) {
  return (
    <span className="relative flex size-9 shrink-0 items-center justify-center">
      <span className="flex size-7 items-center justify-center rounded-full bg-brand-600 text-[11px] font-bold text-white">
        ML
      </span>
      {isWorking && (
        <svg
          viewBox="0 0 36 36"
          aria-hidden="true"
          className={`absolute inset-0 size-9 -rotate-90 ${fraction === null ? 'animate-spin' : ''}`}
        >
          <circle cx="18" cy="18" r={RING_RADIUS} fill="none" strokeWidth="3" className="stroke-brand-100" />
          <circle
            cx="18"
            cy="18"
            r={RING_RADIUS}
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            className="stroke-brand-600 transition-[stroke-dashoffset] duration-300"
            strokeDasharray={RING_LENGTH}
            strokeDashoffset={RING_LENGTH * (1 - (fraction ?? 0.3))}
          />
        </svg>
      )}
    </span>
  );
}

/**
 * Panel thu nhỏ (2026-12-07): viên thuốc nhỏ ở góc phải dưới, không che truyện.
 * Vẫn cho biết đang làm gì (vòng tiến trình + bước + giây), Huỷ được, và có nút
 * "🖼 Dịch ảnh đang thấy" để đọc truyện liên tục mà không cần mở panel.
 */
export function MiniPanel({ onExpand }: MiniPanelProps) {
  const { active, last, view, elapsedMs, inpaintPending } = useJobProgress();
  const [showResult, setShowResult] = useState(false);

  useEffect(() => {
    if (last === null) return;
    setShowResult(true);
    const timer = setTimeout(() => setShowResult(false), RESULT_VISIBLE_MS);
    return () => clearTimeout(timer);
  }, [last]);

  const isWorking = active !== null && view !== null;
  let label: string;
  let tone = 'text-slate-700';
  if (isWorking) {
    label = `${view.label} · ${formatElapsed(elapsedMs)}`;
    tone = 'text-brand-700';
  } else if (inpaintPending > 0) {
    label = 'Đang vẽ bản dịch…';
    tone = 'text-brand-700';
  } else if (showResult && last !== null) {
    label = last.outcome === 'done' ? `✓ ${last.message}` : last.outcome === 'error' ? `⚠ ${last.message}` : 'Đã huỷ';
    tone = last.outcome === 'done' ? 'text-emerald-700' : last.outcome === 'error' ? 'text-red-600' : 'text-slate-500';
  } else {
    label = 'MangaLens';
  }

  return (
    <div
      role="dialog"
      aria-label="MangaLens AI (đã thu nhỏ)"
      className="fixed right-4 bottom-4 z-[2147483647] flex max-w-[calc(100vw-32px)] items-center gap-1 rounded-full border border-slate-200 bg-white py-1 pr-1.5 pl-1 font-sans text-sm text-slate-800 shadow-lg"
    >
      <button
        type="button"
        onClick={onExpand}
        title="Mở rộng panel (Alt+Shift+N)"
        className="flex min-w-0 items-center gap-1.5 rounded-full pr-1 hover:bg-slate-50"
      >
        <ProgressRing fraction={view?.fraction ?? null} isWorking={isWorking} />
        <span aria-live="polite" className={`max-w-52 truncate text-xs font-medium tabular-nums ${tone}`}>
          {label}
        </span>
      </button>

      {isWorking ? (
        <button
          type="button"
          onClick={cancelCurrentJob}
          title="Huỷ lượt đang chạy"
          className="rounded-full px-2 py-1 text-xs font-medium text-slate-500 hover:bg-red-50 hover:text-red-600"
        >
          Huỷ
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void translateVisibleImages()}
          title="Dịch ảnh đang thấy (Alt+Shift+A)"
          aria-label="Dịch ảnh đang thấy"
          className="flex size-8 items-center justify-center rounded-full bg-brand-600 text-sm text-white hover:bg-brand-700"
        >
          {inpaintPending > 0 ? <Spinner className="size-3.5 border-white/40 border-t-white" /> : '🖼'}
        </button>
      )}
      <button
        type="button"
        onClick={onExpand}
        aria-label="Mở rộng panel"
        className="flex size-7 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800"
      >
        ▴
      </button>
    </div>
  );
}
