import { useState } from 'react';

import { enterRegionMode } from '@/stores/interactionMode';
import { useRegions, type Region } from '@/stores/regions';

import { captureRegionsOnPage, scrollRegionIntoView } from '../regionCapture';

type Status =
  | { kind: 'idle' }
  | { kind: 'working'; done: number; total: number }
  | { kind: 'done'; ok: number; failed: number; screenshots: number };

/**
 * Danh sách mọi vùng (Phase 3.5): ảnh thu nhỏ, kích thước, chụp / chụp lại / xoá,
 * và "Chụp tất cả" — gom các vùng cùng màn hình vào một lần chụp.
 * Đây là "hàng đợi" đầu vào cho OCR ở Phase 4.
 */
export function RegionList() {
  const regions = useRegions((state) => state.regions);
  const captures = useRegions((state) => state.captures);
  const activeRegionId = useRegions((state) => state.activeRegionId);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (regions.length === 0) return null;
  const isWorking = status.kind === 'working';

  async function captureList(list: readonly Region[]) {
    setStatus({ kind: 'working', done: 0, total: list.length });
    const report = await captureRegionsOnPage(list, (done, total) => setStatus({ kind: 'working', done, total }));
    const store = useRegions.getState();
    for (const [id, result] of report.captures) store.setCapture(id, result);
    setErrors((previous) => {
      const next = { ...previous };
      for (const region of list) delete next[region.id];
      for (const [id, message] of report.errors) next[id] = message;
      return next;
    });
    setStatus({ kind: 'done', ok: report.captures.size, failed: report.errors.size, screenshots: report.screenshots });
  }

  function focusRegion(region: Region) {
    if (!useRegions.getState().isDrawing) enterRegionMode();
    useRegions.getState().setActiveRegion(region.id);
    scrollRegionIntoView(region);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-700">Vùng ({regions.length})</span>
        <button
          type="button"
          onClick={() => void captureList(regions)}
          disabled={isWorking}
          className="rounded-md bg-slate-800 px-2 py-1 text-xs font-medium text-white hover:bg-slate-900 disabled:cursor-wait disabled:opacity-60"
        >
          {isWorking ? `Đang chụp ${status.done}/${status.total}…` : '📸 Chụp tất cả'}
        </button>
      </div>

      {status.kind === 'done' && (
        <p className={`text-[11px] ${status.failed > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
          Đã chụp {status.ok} vùng bằng {status.screenshots} lần chụp màn hình
          {status.failed > 0 && ` · ${status.failed} vùng lỗi`}
        </p>
      )}

      <ul className="max-h-60 space-y-1 overflow-y-auto">
        {regions.map((region, index) => {
          const capture = captures[region.id];
          const error = errors[region.id];
          const isActive = region.id === activeRegionId;
          return (
            <li
              key={region.id}
              className={`flex items-center gap-2 rounded-md border p-1 ${
                isActive ? 'border-amber-500 bg-amber-50' : 'border-slate-200'
              }`}
            >
              <button
                type="button"
                onClick={() => (capture !== undefined ? useRegions.getState().setPreview(region.id) : focusRegion(region))}
                title={capture !== undefined ? 'Xem ảnh lớn' : 'Chưa chụp — bấm để tới vùng'}
                className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded bg-slate-100 text-[10px] text-slate-400"
              >
                {capture !== undefined ? (
                  <img src={capture.dataUrl} alt={`V${index + 1}`} className="max-h-full max-w-full object-contain" />
                ) : (
                  'chưa chụp'
                )}
              </button>

              <button type="button" onClick={() => focusRegion(region)} className="min-w-0 flex-1 text-left">
                <span className="block text-xs font-semibold text-slate-800">V{index + 1}</span>
                <span className={`block truncate text-[11px] ${error ? 'text-red-600' : 'text-slate-500'}`} title={error}>
                  {error ??
                    (capture !== undefined
                      ? `${capture.width}×${capture.height} px${capture.partial ? ' · ⚠ một phần' : ''}`
                      : 'Bấm 📸 để chụp')}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void captureList([region])}
                disabled={isWorking}
                aria-label={`Chụp lại V${index + 1}`}
                title="Chụp vùng này"
                className="rounded px-1 text-sm hover:bg-slate-100 disabled:opacity-40"
              >
                📸
              </button>
              <button
                type="button"
                onClick={() => useRegions.getState().removeRegion(region.id)}
                disabled={isWorking}
                aria-label={`Xoá V${index + 1}`}
                title="Xoá vùng"
                className="rounded px-1 text-sm text-slate-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
              >
                ✕
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
