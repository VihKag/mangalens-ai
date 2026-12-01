import type { BackendStatus } from '@/types/backend';

/** Màu chấm + chữ cho từng trạng thái. Record bắt buộc đủ 4 trạng thái. */
const STATUS_UI: Record<BackendStatus, { dot: string; text: string }> = {
  unknown: { dot: 'bg-slate-400', text: 'Chưa kiểm tra' },
  checking: { dot: 'bg-amber-400 animate-pulse', text: 'Đang kiểm tra…' },
  online: { dot: 'bg-emerald-500', text: 'Đã kết nối' },
  offline: { dot: 'bg-red-500', text: 'Không kết nối được' },
};

interface BackendStatusBadgeProps {
  status: BackendStatus;
  /** Dòng phụ: URL, độ trễ hoặc lý do lỗi. */
  detail?: string;
  onRefresh?: () => void;
}

/** Hiển thị trạng thái backend local (kết quả của message bg:healthCheck). */
export function BackendStatusBadge({ status, detail, onRefresh }: BackendStatusBadgeProps) {
  const ui = STATUS_UI[status];

  return (
    <div className="rounded-lg border border-slate-200 px-3 py-2 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="text-slate-600">Backend</span>
        <span className="flex items-center gap-1.5 font-medium" role="status">
          <span aria-hidden="true" className={`size-2 rounded-full ${ui.dot}`} />
          {ui.text}
          {onRefresh && (
            <button
              type="button"
              onClick={onRefresh}
              disabled={status === 'checking'}
              aria-label="Kiểm tra lại backend"
              title="Kiểm tra lại"
              className="ml-1 rounded px-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40"
            >
              ↻
            </button>
          )}
        </span>
      </div>
      {detail && <p className="mt-1 truncate text-xs text-slate-500" title={detail}>{detail}</p>}
    </div>
  );
}
