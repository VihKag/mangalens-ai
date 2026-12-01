import {
  SCAN_TRIGGER_LABEL,
  SKIP_REASON_LABEL,
  type ScanInfo,
  type ScanResult,
  type SkipReason,
} from '@/features/image-detection/types';

interface ScanSummaryProps {
  result: ScanResult | null;
  info: ScanInfo | null;
  onRescan: () => void;
}

/** Đếm số ảnh bị loại theo từng lý do, vd. { 'too-small': 2, hidden: 1 }. */
function countByReason(result: ScanResult): Partial<Record<SkipReason, number>> {
  const counts: Partial<Record<SkipReason, number>> = {};
  for (const item of result.skipped) {
    counts[item.reason] = (counts[item.reason] ?? 0) + 1;
  }
  return counts;
}

/** Tóm tắt kết quả quét ảnh trong panel. */
export function ScanSummary({ result, info, onRescan }: ScanSummaryProps) {
  if (result === null) {
    return <p className="mt-3 text-xs text-slate-500">Đang quét ảnh…</p>;
  }

  const counts = countByReason(result);
  const reasonText = (Object.keys(counts) as SkipReason[])
    .map((reason) => `${counts[reason]} ${SKIP_REASON_LABEL[reason]}`)
    .join(', ');
  const crossOriginCount = result.images.filter((image) => image.isCrossOrigin).length;
  const triggerText = info?.triggers.map((trigger) => SCAN_TRIGGER_LABEL[trigger]).join(', ');

  return (
    <div className="mt-3 rounded-lg border border-slate-200 p-3">
      <div className="flex items-baseline justify-between">
        <p>
          <span className="text-xl font-semibold text-brand-700">{result.images.length}</span>
          <span className="ml-1 text-slate-600">ảnh truyện</span>
        </p>
        <button
          type="button"
          onClick={onRescan}
          className="rounded-md px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50"
        >
          ↻ Quét lại
        </button>
      </div>

      <ul className="mt-1 space-y-0.5 text-xs text-slate-500">
        <li>
          Bỏ qua {result.skipped.length}
          {reasonText && ` (${reasonText})`}
        </li>
        {crossOriginCount > 0 && <li>{crossOriginCount} ảnh từ domain khác (cross-origin)</li>}
        {info && (
          <li>
            Tự động · lần quét #{info.scanCount}
            {triggerText && ` · do ${triggerText}`}
          </li>
        )}
        <li>{result.durationMs} ms · chi tiết: F12 → Console</li>
      </ul>
    </div>
  );
}
