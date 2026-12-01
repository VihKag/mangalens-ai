import { getImageElement } from '@/features/image-detection/imageRegistry';
import { getVisibleBox } from '@/features/image-selection/visibleRect';
import { useRegions, type Region } from '@/stores/regions';

import { useLayoutTick } from '../useLayoutTick';

interface RegionBoxProps {
  region: Region;
  /** Số thứ tự hiển thị (1, 2…); null với vùng đang kéo. */
  order: number | null;
}

/**
 * Vẽ một vùng: đổi toạ độ tương đối (0–1) → toạ độ màn hình theo khung HIỆN TẠI
 * của ảnh, rồi cắt (clip-path) theo phần ảnh đang nhìn thấy.
 */
function RegionBox({ region, order }: RegionBoxProps) {
  const image = getImageElement(region.imageId);
  if (image === undefined) return null;
  const visible = getVisibleBox(image);
  if (visible === null) return null;

  const rect = image.getBoundingClientRect();
  const left = rect.left + region.x * rect.width;
  const top = rect.top + region.y * rect.height;
  const width = region.width * rect.width;
  const height = region.height * rect.height;

  // Phần của vùng nằm ngoài phần ảnh nhìn thấy được → cắt bỏ.
  const clipTop = Math.max(0, visible.top - top);
  const clipLeft = Math.max(0, visible.left - left);
  const clipBottom = Math.max(0, top + height - visible.bottom);
  const clipRight = Math.max(0, left + width - visible.right);

  const isDraft = order === null;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed z-[2147483646] border-2 font-sans ${
        isDraft ? 'border-dashed border-amber-500 bg-amber-400/15' : 'border-solid border-amber-500 bg-amber-400/10'
      }`}
      style={{
        left,
        top,
        width,
        height,
        clipPath: `inset(${clipTop}px ${clipRight}px ${clipBottom}px ${clipLeft}px)`,
      }}
    >
      {order !== null && (
        <span className="absolute -top-px -left-px rounded-br-md bg-amber-500 px-1.5 py-0.5 text-xs font-bold text-white">
          V{order}
        </span>
      )}
      {isDraft && (
        <span className="absolute right-1 bottom-1 rounded bg-slate-900/80 px-1.5 py-0.5 text-xs text-white">
          {Math.round(width)}×{Math.round(height)}
        </span>
      )}
    </div>
  );
}

/** Vẽ mọi vùng đã khoanh + vùng đang kéo. */
export function RegionOverlay() {
  const regions = useRegions((state) => state.regions);
  const draft = useRegions((state) => state.draft);
  useLayoutTick(regions.length > 0 || draft !== null);

  return (
    <>
      {regions.map((region, index) => (
        <RegionBox key={region.id} region={region} order={index + 1} />
      ))}
      {draft !== null && <RegionBox key={draft.id} region={draft} order={null} />}
    </>
  );
}
