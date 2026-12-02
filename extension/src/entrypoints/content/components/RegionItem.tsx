import { averageScore, freshOcr, useOcr } from '@/stores/ocr';
import { useRegions, type Region } from '@/stores/regions';

import { runCapture } from '../captureActions';
import { runOcr } from '../ocrActions';

interface RegionItemProps {
  region: Region;
  order: number;
  isBusy: boolean;
  onFocus: (region: Region) => void;
}

/** Màu theo độ tin cậy OCR: xanh ≥ 90%, vàng ≥ 70%, đỏ < 70% (nên kiểm tra lại). */
function scoreClass(score: number): string {
  if (score >= 0.9) return 'bg-emerald-100 text-emerald-800';
  if (score >= 0.7) return 'bg-amber-100 text-amber-800';
  return 'bg-red-100 text-red-700';
}

/**
 * Một dòng trong danh sách vùng (Phase 3.5 + 4.5): ảnh thu nhỏ, trạng thái chụp,
 * chữ OCR (sửa được), độ tin cậy, nút 📸 / 🔤 / ✕.
 */
export function RegionItem({ region, order, isBusy, onFocus }: RegionItemProps) {
  const capture = useRegions((state) => state.captures[region.id]);
  const isActive = useRegions((state) => state.activeRegionId === region.id);
  const ocr = freshOcr(
    useOcr((state) => state.results[region.id]),
    capture,
  );
  const edit = useOcr((state) => state.edits[region.id]);
  const ocrError = useOcr((state) => state.errors[region.id]);
  const score = ocr === undefined ? null : averageScore(ocr);
  const text = edit ?? ocr?.result.text ?? '';

  return (
    <li className={`space-y-1 rounded-md border p-1 ${isActive ? 'border-amber-500 bg-amber-50' : 'border-slate-200'}`}>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => (capture !== undefined ? useRegions.getState().setPreview(region.id) : onFocus(region))}
          title={capture !== undefined ? 'Xem ảnh lớn' : 'Chưa chụp — bấm để tới vùng'}
          className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded bg-slate-100 text-[10px] text-slate-400"
        >
          {capture !== undefined ? (
            <img src={capture.dataUrl} alt={`V${order}`} className="max-h-full max-w-full object-contain" />
          ) : (
            'chưa chụp'
          )}
        </button>

        <button type="button" onClick={() => onFocus(region)} className="min-w-0 flex-1 text-left">
          <span className="flex items-center gap-1 text-xs font-semibold text-slate-800">
            V{order}
            {score !== null && (
              <span className={`rounded px-1 text-[10px] font-medium ${scoreClass(score)}`} title="Độ tin cậy OCR trung bình">
                {Math.round(score * 100)}%
              </span>
            )}
          </span>
          <span className="block truncate text-[11px] text-slate-500">
            {capture !== undefined
              ? `${capture.width}×${capture.height} px${capture.partial ? ' · ⚠ một phần' : ''}`
              : 'Bấm 📸 hoặc 🔤'}
          </span>
        </button>

        <button
          type="button"
          onClick={() => void runCapture([region])}
          disabled={isBusy}
          aria-label={`Chụp lại V${order}`}
          title="Chụp vùng này"
          className="rounded px-1 text-sm hover:bg-slate-100 disabled:opacity-40"
        >
          📸
        </button>
        <button
          type="button"
          onClick={() => void runOcr([region.id])}
          disabled={isBusy}
          aria-label={`Đọc chữ V${order}`}
          title="Đọc chữ (tự chụp nếu chưa có ảnh)"
          className="rounded px-1 text-sm hover:bg-slate-100 disabled:opacity-40"
        >
          🔤
        </button>
        <button
          type="button"
          onClick={() => useRegions.getState().removeRegion(region.id)}
          disabled={isBusy}
          aria-label={`Xoá V${order}`}
          title="Xoá vùng"
          className="rounded px-1 text-sm text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
        >
          ✕
        </button>
      </div>

      {ocrError !== undefined && <p className="px-1 text-[11px] text-red-600">{ocrError}</p>}

      {ocr !== undefined && (
        <div className="space-y-0.5">
          {/* Sửa tay khi OCR đọc sai — bản sửa sẽ được dùng để dịch (Phase 5). */}
          <textarea
            value={text}
            onChange={(event) => useOcr.getState().setEdit(region.id, event.target.value)}
            rows={Math.min(4, Math.max(1, text.split('\n').length))}
            lang={ocr.lang}
            placeholder="(không đọc được chữ nào)"
            className="w-full resize-y rounded border border-slate-200 px-1.5 py-1 text-xs leading-snug text-slate-800 focus:border-brand-500 focus:outline-none"
          />
          <div className="flex justify-between px-0.5 text-[10px] text-slate-400">
            <span>
              {ocr.result.lines.length} dòng · {Math.round(ocr.result.elapsedMs)} ms
            </span>
            {edit !== undefined && (
              <button
                type="button"
                onClick={() => useOcr.getState().setEdit(region.id, null)}
                className="text-brand-700 hover:underline"
              >
                ↺ bản gốc OCR
              </button>
            )}
          </div>
        </div>
      )}
    </li>
  );
}
