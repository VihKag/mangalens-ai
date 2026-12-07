import { formatElapsed, JOB_STAGES, STAGE_LABEL } from '@/features/progress/progress';
import { useJob } from '@/stores/job';

import { cancelCurrentJob } from '../jobActions';
import { useJobProgress } from '../useJobProgress';

/** Thanh tiến trình: có % → thanh đầy dần; không đo được (bước dịch) → vạch chạy qua lại. */
export function ProgressBar({ fraction, className = '' }: { fraction: number | null; className?: string }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={fraction === null ? undefined : Math.round(fraction * 100)}
      className={`relative h-1.5 overflow-hidden rounded-full bg-brand-100 text-brand-600 ${className}`}
    >
      {fraction === null ? (
        <span className="ml-indeterminate" />
      ) : (
        <span
          className="absolute inset-y-0 left-0 rounded-full bg-current transition-[width] duration-300"
          style={{ width: `${Math.max(4, Math.round(fraction * 100))}%` }}
        />
      )}
    </div>
  );
}

export function Spinner({ className = 'size-3.5 border-brand-200 border-t-brand-600' }: { className?: string }) {
  return <span aria-hidden="true" className={`inline-block shrink-0 animate-spin rounded-full border-2 ${className}`} />;
}

const OUTCOME_STYLE = {
  done: { icon: '✓', className: 'bg-emerald-50 text-emerald-800' },
  error: { icon: '⚠', className: 'bg-red-50 text-red-700' },
  cancelled: { icon: '■', className: 'bg-slate-100 text-slate-600' },
} as const;

/**
 * Khối tiến trình ở đầu panel (2026-12-07), luôn nhìn thấy dù danh sách vùng dài:
 *  - đang chạy: bước hiện tại (Chụp › Đọc chữ › Dịch), số vùng, thời gian đã chờ, thanh tiến trình,
 *    lời nhắn khi chờ lâu, nút Huỷ;
 *  - xong: kết quả của lượt vừa chạy + thời gian (bấm ✕ để ẩn).
 */
export function JobProgress() {
  const { active, last, view, elapsedMs, hint } = useJobProgress();

  if (active !== null && view !== null) {
    const stages = JOB_STAGES[active.kind];
    return (
      <div className="mt-3 space-y-1.5 rounded-lg border border-brand-200 bg-brand-50 p-2.5" aria-live="polite">
        <div className="flex items-center gap-2">
          <Spinner />
          <p className="min-w-0 flex-1 truncate text-xs font-semibold text-brand-800">{view.label}…</p>
          <span className="text-[11px] text-slate-500 tabular-nums">{formatElapsed(elapsedMs)}</span>
          <button
            type="button"
            onClick={cancelCurrentJob}
            className="rounded-md px-1.5 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-white hover:text-red-600"
          >
            Huỷ
          </button>
        </div>
        {stages.length > 1 && (
          <ol className="flex items-center gap-1 text-[11px]">
            {stages.map((stage, index) => (
              <li
                key={stage}
                className={`flex items-center gap-1 ${
                  index < view.stepIndex
                    ? 'text-emerald-700'
                    : index === view.stepIndex
                      ? 'font-semibold text-brand-700'
                      : 'text-slate-400'
                }`}
              >
                {index > 0 && <span className="text-slate-300">›</span>}
                <span>{index < view.stepIndex ? '✓' : index === view.stepIndex ? '●' : '○'}</span>
                {STAGE_LABEL[stage]}
              </li>
            ))}
          </ol>
        )}
        <ProgressBar fraction={view.fraction} />
        {hint !== null && <p className="text-[11px] leading-snug text-slate-500">{hint}</p>}
      </div>
    );
  }

  if (last === null) return null;
  const style = OUTCOME_STYLE[last.outcome];
  return (
    <div className={`mt-3 flex items-start gap-2 rounded-lg px-2.5 py-1.5 text-xs ${style.className}`} role="status">
      <span aria-hidden="true">{style.icon}</span>
      <p className="min-w-0 flex-1 leading-snug">
        {last.message}
        {last.outcome !== 'error' && <span className="opacity-70"> · {formatElapsed(last.elapsedMs)}</span>}
      </p>
      <button
        type="button"
        onClick={() => useJob.setState({ last: null })}
        aria-label="Ẩn thông báo"
        className="rounded px-1 opacity-60 hover:opacity-100"
      >
        ✕
      </button>
    </div>
  );
}
