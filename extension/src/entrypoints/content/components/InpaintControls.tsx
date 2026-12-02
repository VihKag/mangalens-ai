import { useStorageItem } from '@/hooks/useStorageItem';
import { inpaintTextItem } from '@/storage/settings';
import { useInpaint } from '@/stores/inpaint';
import { useRegions } from '@/stores/regions';

const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';

/**
 * Phase 8: ô bật/tắt xoá chữ gốc (chỉ hiện ở chế độ "Trong ảnh") + trạng thái / lỗi xoá chữ.
 * Xoá chữ chạy tự động trong TranslationOverlay; ở đây chỉ hiển thị.
 */
export function InpaintControls() {
  const inpaintText = useStorageItem(inpaintTextItem, isBoolean);
  const pendingCount = useInpaint((state) => Object.keys(state.pending).length);
  const errors = useInpaint((state) => state.errors);
  const captures = useRegions((state) => state.captures);

  // Chỉ báo lỗi của ảnh chụp HIỆN TẠI (ảnh cũ đã được chụp lại thì lỗi cũ không còn ý nghĩa).
  const currentErrors = Object.entries(errors).filter(([id, error]) => captures[id]?.capturedAt === error.capturedAt);
  const firstError = currentErrors[0]?.[1].message;

  return (
    <div className="space-y-0.5 text-[11px] text-slate-600">
      <label className="flex items-center gap-1" title="Tắt → che chữ gốc bằng nền trắng như trước">
        <input
          type="checkbox"
          checked={inpaintText.value}
          disabled={!inpaintText.isLoaded}
          onChange={(event) => void inpaintText.setValue(event.target.checked)}
        />
        Xoá chữ gốc trong ảnh (inpainting)
      </label>
      {inpaintText.value && pendingCount > 0 && <p className="text-slate-500">Đang xoá chữ {pendingCount} vùng…</p>}
      {inpaintText.value && firstError !== undefined && (
        <p className="text-red-600">
          {currentErrors.length > 1 ? `${currentErrors.length} vùng xoá chữ lỗi: ` : 'Xoá chữ lỗi: '}
          {firstError}
        </p>
      )}
    </div>
  );
}
