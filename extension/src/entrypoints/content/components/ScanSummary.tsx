import { SCAN_TRIGGER_LABEL, SKIP_REASON_LABEL, type ScanResult, type SkipReason } from '@/features/image-detection/types';
import { useImageScanStore } from '@/stores/imageScan';

interface ScanSummaryProps {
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

/** [1, 2, 3, 5, 7, 8] → "1–3, 5, 7–8" */
function formatRanges(numbers: readonly number[]): string {
  const parts: string[] = [];
  let start = numbers[0];
  let prev = start;
  for (const n of [...numbers.slice(1), Number.NaN]) {
    if (start === undefined || prev === undefined) break;
    if (n === prev + 1) {
      prev = n;
      continue;
    }
    parts.push(start === prev ? `${start}` : `${start}–${prev}`);
    start = n;
    prev = n;
  }
  return parts.join(', ');
}

/** Tóm tắt kết quả quét ảnh trong panel (đọc trực tiếp từ store). */
export function ScanSummary({ onRescan }: ScanSummaryProps) {
  const result = useImageScanStore((state) => state.result);
  const info = useImageScanStore((state) => state.info);
  const stats = useImageScanStore((state) => state.stats);
  const visibleIds = useImageScanStore((state) => state.visibleIds);

  if (result === null) {
    return <p className="mt-3 text-xs text-slate-500">Đang quét ảnh…</p>;
  }

  const counts = countByReason(result);
  const reasonText = (Object.keys(counts) as SkipReason[])
    .map((reason) => `${counts[reason]} ${SKIP_REASON_LABEL[reason]}`)
    .join(', ');
  const crossOriginCount = result.images.filter((image) => image.isCrossOrigin).length;
  const taintedCount = result.images.filter((image) => image.pixelAccess === 'tainted').length;
  const triggerText = info?.triggers.map((trigger) => SCAN_TRIGGER_LABEL[trigger]).join(', ');

  // Số thứ tự (1-based, theo thứ tự trong trang) của các ảnh đang nhìn thấy.
  const visiblePositions = result.images
    .map((image, index) => (visibleIds.has(image.id) ? index + 1 : null))
    .filter((position): position is number => position !== null);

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

      <p className="mt-1 text-xs font-medium text-slate-700">
        {/* Số thứ tự tính trong các ảnh ĐÃ phát hiện (ảnh lazy chưa tải không được đếm). */}
        {visiblePositions.length > 0
          ? `Đang thấy: #${formatRanges(visiblePositions)} (trong ${result.images.length} ảnh đã phát hiện)`
          : 'Không có ảnh truyện nào trên màn hình'}
      </p>

      <ul className="mt-1 space-y-0.5 text-xs text-slate-500">
        <li>
          Bỏ qua {result.skipped.length}
          {reasonText && ` (${reasonText})`}
        </li>
        {crossOriginCount > 0 && (
          <li>
            {crossOriginCount} ảnh từ domain khác
            {taintedCount > 0 && ` · ${taintedCount} khoá pixel (vẫn dịch được nhờ chụp màn hình)`}
          </li>
        )}
        {info && (
          <li>
            Tự động · lần quét #{info.scanCount}
            {triggerText && ` · do ${triggerText}`}
          </li>
        )}
        {stats && (
          <li>
            Quét {stats.lastMs} ms (TB {stats.avgMs} · max {stats.maxMs}) · chi tiết: F12 → Console
          </li>
        )}
      </ul>
    </div>
  );
}
