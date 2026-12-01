import { getImageElement } from '@/features/image-detection/imageRegistry';
import { mapRegion, type Rect } from '@/features/region-selection/coordinates';
import { useRegions } from '@/stores/regions';

import { useLayoutTick } from '../useLayoutTick';

const formatRect = (rect: Rect): string =>
  `${Math.round(rect.x)}, ${Math.round(rect.y)} · ${Math.round(rect.width)}×${Math.round(rect.height)}`;

/**
 * Bảng toạ độ của vùng đang chỉnh, trong cả 3 hệ (để học + kiểm tra độ chính xác).
 * Cập nhật khi cuộn/zoom (CSS và device px đổi theo; natural px KHÔNG đổi).
 */
export function RegionCoordinates() {
  const region = useRegions((state) =>
    state.isDrawing ? state.regions.find((candidate) => candidate.id === state.activeRegionId) : undefined,
  );
  useLayoutTick(region !== undefined);

  if (region === undefined) return null;
  const image = getImageElement(region.imageId);
  if (image === undefined) return null;
  const coords = mapRegion(region, image);

  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 rounded-md bg-slate-50 px-2 py-1.5 font-mono text-[11px] text-slate-700">
      <dt className="text-slate-500">CSS px</dt>
      <dd>{formatRect(coords.css)}</dd>
      <dt className="text-slate-500">Device</dt>
      <dd>
        {formatRect(coords.device)} <span className="text-slate-400">(×{coords.deviceScale})</span>
      </dd>
      <dt className="text-slate-500">Ảnh gốc</dt>
      <dd>
        {formatRect(coords.natural)}{' '}
        <span className="text-slate-400">
          / {image.naturalWidth}×{image.naturalHeight}
        </span>
      </dd>
    </dl>
  );
}
