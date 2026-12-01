import { useEffect } from 'react';

import { useRegions } from '@/stores/regions';

/**
 * Xem ảnh chụp của một vùng ở cỡ lớn (Phase 3.5).
 * Đóng bằng: nút Đóng, click nền tối, hoặc Esc.
 */
export function CaptureLightbox() {
  const previewId = useRegions((state) => state.previewRegionId);
  const capture = useRegions((state) => (previewId === null ? undefined : state.captures[previewId]));
  const order = useRegions((state) => state.regions.findIndex((region) => region.id === previewId) + 1);
  const close = () => useRegions.getState().setPreview(null);

  // Esc đóng ảnh. Listener chỉ tồn tại khi ảnh đang mở.
  useEffect(() => {
    if (previewId === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopImmediatePropagation(); // không để Esc này thoát luôn chế độ khoanh vùng
      useRegions.getState().setPreview(null);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [previewId]);

  if (previewId === null || capture === undefined) return null;

  return (
    <div
      role="dialog"
      aria-label={`Ảnh chụp vùng V${order}`}
      onClick={close}
      className="pointer-events-auto fixed inset-0 z-[2147483647] flex items-center justify-center bg-slate-900/70 p-6 font-sans"
    >
      <figure
        onClick={(event) => event.stopPropagation()}
        className="flex max-h-full max-w-full flex-col gap-2 rounded-lg bg-white p-3 shadow-lg"
      >
        <div className="flex min-h-0 justify-center overflow-auto rounded bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#fff_0%_50%)] bg-[length:12px_12px]">
          {/* Hiện đúng pixel ảnh chụp (không co giãn) cho tới khi vượt khung màn hình. */}
          <img src={capture.dataUrl} alt={`Ảnh chụp vùng V${order}`} className="max-h-[75vh] max-w-[85vw] object-contain" />
        </div>
        <figcaption className="flex items-center justify-between gap-4 text-xs text-slate-600">
          <span>
            <b className="text-slate-800">V{order}</b> · {capture.width}×{capture.height} px · ×
            {Math.round(capture.scale * 100) / 100}
            {capture.partial && <span className="ml-1 text-amber-700">· ⚠ chỉ một phần</span>}
          </span>
          <span className="flex gap-3">
            <a href={capture.dataUrl} download={`mangalens-V${order}.png`} className="font-medium text-brand-700 hover:underline">
              Tải PNG
            </a>
            <button type="button" onClick={close} className="font-medium text-slate-700 hover:underline">
              Đóng (Esc)
            </button>
          </span>
        </figcaption>
      </figure>
    </div>
  );
}
