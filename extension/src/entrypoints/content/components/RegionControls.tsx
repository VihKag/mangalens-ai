import { Fragment } from 'react';

import { enterRegionMode } from '@/stores/interactionMode';
import { useRegions } from '@/stores/regions';
import { useTranslation } from '@/stores/translation';

import { translateVisibleImages } from '../imageActions';

import { RegionCoordinates } from './RegionCoordinates';
import { RegionList } from './RegionList';

/** Nút bật/tắt chế độ khoanh vùng + số vùng đã khoanh. */
export function RegionControls() {
  const isDrawing = useRegions((state) => state.isDrawing);
  const regionCount = useRegions((state) => state.regions.length);
  const isTranslating = useTranslation((state) => state.status.kind === 'working');
  const { stopDrawing, clearRegions } = useRegions.getState();

  return (
    <div className="mt-3 space-y-2 border-t border-slate-100 pt-3">
      <button
        type="button"
        onClick={() => void translateVisibleImages()}
        disabled={isTranslating}
        title="Dịch phần ảnh truyện đang hiện trên màn hình, không cần khoanh vùng (ảnh đang chọn nếu có)"
        className="w-full rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
      >
        {isTranslating ? 'Đang dịch…' : '🖼 Dịch ảnh đang thấy'}
      </button>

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

      <RegionList />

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

      {/* <details>: khối thu gọn có sẵn của HTML, không cần state React. */}
      <details className="text-[11px] text-slate-500">
        <summary className="cursor-pointer select-none font-medium text-slate-600">⌨ Phím tắt</summary>
        <dl className="mt-1 grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5">
          {SHORTCUT_HINTS.map(([keys, label]) => (
            <Fragment key={keys}>
              <dt>
                <kbd className="rounded border border-slate-300 bg-slate-50 px-1 font-mono text-[10px] text-slate-700">
                  {keys}
                </kbd>
              </dt>
              <dd>{label}</dd>
            </Fragment>
          ))}
        </dl>
      </details>
    </div>
  );
}

const SHORTCUT_HINTS: readonly (readonly [string, string])[] = [
  ['Alt+Shift+L', 'Mở panel trên trang'],
  ['Alt+Shift+R', 'Bật / tắt khoanh vùng'],
  ['Alt+Shift+C', 'Chụp tất cả vùng'],
  ['Alt+Shift+O', 'Đọc chữ tất cả vùng'],
  ['Alt+Shift+T', 'Dịch tất cả vùng'],
  ['Alt+Shift+A', 'Dịch ảnh đang thấy'],
  ['Alt+Shift+H', 'Ẩn / hiện bản dịch trên trang'],
  ['Alt+Shift+N', 'Thu nhỏ / mở rộng panel'],
  ['Delete', 'Xoá vùng đang chỉnh'],
  ['← ↑ → ↓', 'Dịch vùng 1 px (Shift: 10 px)'],
  ['Esc', 'Đóng ảnh lớn / huỷ vùng đang kéo / thoát'],
];
