import { useImageSelection } from '@/stores/imageSelection';
import { enterPickMode } from '@/stores/interactionMode';

/** Nút bật/tắt chế độ chọn ảnh + số ảnh đã chọn. */
export function SelectionControls() {
  const isPicking = useImageSelection((state) => state.isPicking);
  const selectedCount = useImageSelection((state) => state.selectedIds.length);
  const { stopPicking, clearSelection } = useImageSelection.getState();

  return (
    <div className="mt-3 space-y-2">
      <button
        type="button"
        onClick={isPicking ? stopPicking : enterPickMode}
        aria-pressed={isPicking}
        className={`w-full rounded-lg px-3 py-2 text-sm font-medium ${
          isPicking
            ? 'border border-brand-600 bg-brand-50 text-brand-700 hover:bg-brand-100'
            : 'bg-brand-600 text-white hover:bg-brand-700'
        }`}
      >
        {isPicking ? 'Dừng chọn ảnh (Esc)' : 'Chọn ảnh'}
      </button>

      {isPicking && (
        <p className="text-xs text-slate-500">Rê chuột lên ảnh truyện để xem viền, click để chọn hoặc bỏ chọn.</p>
      )}

      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-600">
          Đã chọn: <span className="font-semibold text-slate-800">{selectedCount}</span> ảnh
        </span>
        {selectedCount > 0 && (
          <button
            type="button"
            onClick={clearSelection}
            className="rounded-md px-2 py-1 font-medium text-red-600 hover:bg-red-50"
          >
            Bỏ chọn tất cả
          </button>
        )}
      </div>
    </div>
  );
}
