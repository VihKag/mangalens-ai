import { enterRegionMode } from '@/stores/interactionMode';
import { useRegions } from '@/stores/regions';

import { RegionCapturePreview } from './RegionCapturePreview';
import { RegionCoordinates } from './RegionCoordinates';

/** Nút bật/tắt chế độ khoanh vùng + số vùng đã khoanh. */
export function RegionControls() {
  const isDrawing = useRegions((state) => state.isDrawing);
  const regionCount = useRegions((state) => state.regions.length);
  const { stopDrawing, clearRegions } = useRegions.getState();

  return (
    <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
      <button
        type="button"
        onClick={isDrawing ? stopDrawing : enterRegionMode}
        aria-pressed={isDrawing}
        className={`w-full rounded-lg px-3 py-2 text-sm font-medium ${
          isDrawing
            ? 'border border-amber-500 bg-amber-50 text-amber-700 hover:bg-amber-100'
            : 'bg-amber-500 text-white hover:bg-amber-600'
        }`}
      >
        {isDrawing ? 'Dừng khoanh vùng (Esc)' : 'Khoanh vùng cần dịch'}
      </button>

      {isDrawing && (
        <p className="text-xs text-slate-500">
          Nhấn giữ chuột trên ảnh truyện rồi kéo quanh bong bóng thoại. Esc: huỷ vùng đang kéo / thoát.
        </p>
      )}

      <RegionCoordinates />

      <RegionCapturePreview />

      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-600">
          Vùng đã khoanh: <span className="font-semibold text-slate-800">{regionCount}</span>
        </span>
        {regionCount > 0 && (
          <button
            type="button"
            onClick={clearRegions}
            className="rounded-md px-2 py-1 font-medium text-red-600 hover:bg-red-50"
          >
            Xoá hết vùng
          </button>
        )}
      </div>
    </div>
  );
}
