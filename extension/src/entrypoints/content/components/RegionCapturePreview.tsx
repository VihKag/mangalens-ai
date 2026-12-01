import { useState } from 'react';

import { useRegions } from '@/stores/regions';

import { captureRegionOnPage } from '../regionCapture';

type Status = { kind: 'idle' } | { kind: 'working' } | { kind: 'error'; message: string };

/**
 * Nút "Chụp vùng" + ảnh xem trước cho vùng đang chỉnh (Phase 3.4).
 * Ảnh xem trước cho biết vùng cắt có đúng chữ không — trước khi gửi OCR ở Phase 4.
 */
export function RegionCapturePreview() {
  const region = useRegions((state) =>
    state.isDrawing ? state.regions.find((candidate) => candidate.id === state.activeRegionId) : undefined,
  );
  const order = useRegions((state) => state.regions.findIndex((candidate) => candidate.id === state.activeRegionId) + 1);
  const capture = useRegions((state) => (region === undefined ? undefined : state.captures[region.id]));
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  if (region === undefined) return null;

  async function handleCapture() {
    if (region === undefined) return;
    setStatus({ kind: 'working' });
    try {
      const result = await captureRegionOnPage(region);
      useRegions.getState().setCapture(region.id, result);
      setStatus({ kind: 'idle' });
    } catch (err: unknown) {
      setStatus({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  }

  return (
    <div className="space-y-2 rounded-md border border-slate-200 p-2">
      <button
        type="button"
        onClick={() => void handleCapture()}
        disabled={status.kind === 'working'}
        className="w-full rounded-md bg-slate-800 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-900 disabled:cursor-wait disabled:opacity-60"
      >
        {status.kind === 'working' ? 'Đang chụp…' : `📸 Chụp vùng V${order}`}
      </button>

      {status.kind === 'error' && (
        <p role="alert" className="rounded bg-red-50 px-2 py-1 text-xs text-red-700">
          {status.message}
        </p>
      )}

      {capture !== undefined && (
        <figure className="space-y-1">
          {/* Nền ô cờ để thấy rõ mép ảnh và vùng trong suốt */}
          <div className="flex max-h-40 justify-center overflow-hidden rounded bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#fff_0%_50%)] bg-[length:12px_12px]">
            <img src={capture.dataUrl} alt={`Ảnh chụp vùng V${order}`} className="max-h-40 object-contain" />
          </div>
          <figcaption className="flex items-center justify-between text-[11px] text-slate-500">
            <span>
              {capture.width}×{capture.height} px · ×{Math.round(capture.scale * 100) / 100}
            </span>
            <a
              href={capture.dataUrl}
              download={`mangalens-V${order}.png`}
              className="font-medium text-brand-700 hover:underline"
            >
              Tải PNG
            </a>
          </figcaption>
          {capture.partial && (
            <p className="text-[11px] text-amber-700">
              ⚠ Chỉ chụp được phần vùng đang hiển thị (phần còn lại bị khung cuộn che).
            </p>
          )}
        </figure>
      )}
    </div>
  );
}
