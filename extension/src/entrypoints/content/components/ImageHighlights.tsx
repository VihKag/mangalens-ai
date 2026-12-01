import { getImageElement } from '@/features/image-detection/imageRegistry';
import { getVisibleBox } from '@/features/image-selection/visibleRect';
import { useImageSelection } from '@/stores/imageSelection';

import { useLayoutTick } from '../useLayoutTick';

interface HighlightBoxProps {
  id: string;
  /** Số thứ tự chọn (1, 2…) hoặc null nếu chưa chọn. */
  order: number | null;
  isHovered: boolean;
}

/**
 * Một khung viền vẽ ĐÈ lên ảnh (position: fixed theo toạ độ màn hình).
 * Không sửa style của <img> của trang; pointer-events: none để chuột "xuyên qua".
 */
function HighlightBox({ id, order, isHovered }: HighlightBoxProps) {
  const element = getImageElement(id);
  if (element === undefined) return null;

  // Phần ảnh đang nhìn thấy (đã trừ phần bị khung cuộn che / ngoài màn hình).
  const visible = getVisibleBox(element);
  if (visible === null) return null;

  // Vẽ khung theo KÍCH THƯỚC ĐẦY ĐỦ của ảnh, rồi dùng clip-path cắt bớt phần không
  // nhìn thấy → viền chỉ xuất hiện ở cạnh thật của ảnh, không "tràn" ra ngoài khung cuộn.
  const rect = element.getBoundingClientRect();
  const clipPath = `inset(${visible.top - rect.top}px ${rect.right - visible.right}px ${rect.bottom - visible.bottom}px ${visible.left - rect.left}px)`;

  const isSelected = order !== null;
  const borderClass = isSelected ? 'border-solid border-brand-600' : 'border-dashed border-brand-500 bg-brand-500/10';

  return (
    <div
      aria-hidden="true"
      // font-sans: khung nằm NGOÀI panel nên không thừa hưởng font của panel
      // (`:host { all: initial }` reset font về mặc định có chân).
      className={`pointer-events-none fixed z-[2147483646] rounded-sm border-[3px] font-sans ${borderClass}`}
      style={{ left: rect.left, top: rect.top, width: rect.width, height: rect.height, clipPath }}
    >
      {isSelected && (
        <span className="absolute top-1 left-1 flex size-7 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white shadow">
          {order}
        </span>
      )}
      {isHovered && (
        <span className="absolute top-1 right-1 rounded-md bg-slate-900/80 px-2 py-1 text-xs text-white">
          {isSelected ? 'Click để bỏ chọn' : 'Click để chọn'}
        </span>
      )}
    </div>
  );
}

/** Vẽ khung cho: ảnh đã chọn (luôn hiện) + ảnh đang hover (chỉ khi đang ở chế độ chọn). */
export function ImageHighlights() {
  const isPicking = useImageSelection((state) => state.isPicking);
  const hoveredId = useImageSelection((state) => state.hoveredId);
  const selectedIds = useImageSelection((state) => state.selectedIds);

  const visibleHoveredId = isPicking ? hoveredId : null;
  const showHoverOnly = visibleHoveredId !== null && !selectedIds.includes(visibleHoveredId);
  useLayoutTick(selectedIds.length > 0 || visibleHoveredId !== null);

  return (
    <>
      {selectedIds.map((id, index) => (
        <HighlightBox key={id} id={id} order={index + 1} isHovered={id === visibleHoveredId} />
      ))}
      {showHoverOnly && <HighlightBox key={visibleHoveredId} id={visibleHoveredId} order={null} isHovered />}
    </>
  );
}
