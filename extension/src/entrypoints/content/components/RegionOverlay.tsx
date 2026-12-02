import { getImageElement } from "@/features/image-detection/imageRegistry";
import {
  RESIZE_HANDLES,
  type ResizeHandle,
} from "@/features/region-selection/geometry";
import { getVisibleBox } from "@/features/image-selection/visibleRect";
import { useRegions, type Region } from "@/stores/regions";
import { useTranslation } from "@/stores/translation";

import { useLayoutTick } from "../useLayoutTick";
import { useRegionDrag } from "../useRegionDrag";
import { useShownTranslations } from "../useShownTranslations";

/** Vị trí + con trỏ chuột của từng điểm nắm (điểm nắm 12×12 px, tâm nằm trên cạnh). */
const HANDLE_STYLE: Record<
  ResizeHandle,
  { className: string; cursor: string }
> = {
  nw: { className: "-top-1.5 -left-1.5", cursor: "nwse-resize" },
  n: { className: "-top-1.5 left-1/2 -translate-x-1/2", cursor: "ns-resize" },
  ne: { className: "-top-1.5 -right-1.5", cursor: "nesw-resize" },
  e: { className: "top-1/2 -right-1.5 -translate-y-1/2", cursor: "ew-resize" },
  se: { className: "-right-1.5 -bottom-1.5", cursor: "nwse-resize" },
  s: {
    className: "-bottom-1.5 left-1/2 -translate-x-1/2",
    cursor: "ns-resize",
  },
  sw: { className: "-bottom-1.5 -left-1.5", cursor: "nesw-resize" },
  w: { className: "top-1/2 -left-1.5 -translate-y-1/2", cursor: "ew-resize" },
};

interface RegionBoxProps {
  region: Region;
  /** Số thứ tự hiển thị (1, 2…); null với vùng đang kéo vẽ (draft). */
  order: number | null;
  /** Đang ở chế độ khoanh vùng → vùng nhận chuột (kéo/đổi cỡ được). */
  isEditable: boolean;
  /** Vùng đang được chỉnh → hiện 8 điểm nắm. */
  isActive: boolean;
}

/**
 * Vẽ một vùng: đổi toạ độ tương đối (0–1) → toạ độ màn hình theo khung HIỆN TẠI
 * của ảnh, rồi cắt (clip-path) theo phần ảnh đang nhìn thấy.
 */
function RegionBox({ region, order, isEditable, isActive }: RegionBoxProps) {
  const { dragProps } = useRegionDrag(region);

  const image = getImageElement(region.imageId);
  if (image === undefined) return null;
  const visible = getVisibleBox(image);
  if (visible === null) return null;

  const rect = image.getBoundingClientRect();
  const left = rect.left + region.x * rect.width;
  const top = rect.top + region.y * rect.height;
  const width = region.width * rect.width;
  const height = region.height * rect.height;

  // Phần của vùng nằm ngoài phần ảnh nhìn thấy được → cắt bỏ. Chỉ đặt clip-path khi
  // thực sự cần cắt, vì clip-path cũng cắt luôn nửa ngoài của các điểm nắm.
  const clip = {
    top: Math.max(0, visible.top - top),
    right: Math.max(0, left + width - visible.right),
    bottom: Math.max(0, top + height - visible.bottom),
    left: Math.max(0, visible.left - left),
  };
  const needsClip =
    clip.top > 0 || clip.right > 0 || clip.bottom > 0 || clip.left > 0;

  const isDraft = order === null;
  const canEdit = isEditable && !isDraft;

  return (
    <div
      aria-hidden="true"
      {...(canEdit ? dragProps("move") : {})}
      className={`fixed z-[2147483646] font-sans ${canEdit ? "pointer-events-auto" : "pointer-events-none"} ${
        isDraft
          ? "border-2 border-dashed border-amber-500 bg-amber-400/15"
          : isActive
            ? "border-2 border-solid border-amber-600 bg-amber-400/20"
            : "border-2 border-solid border-amber-500 bg-amber-400/10"
      }`}
      style={{
        left,
        top,
        width,
        height,
        cursor: canEdit ? "move" : undefined,
        clipPath: needsClip
          ? `inset(${clip.top}px ${clip.right}px ${clip.bottom}px ${clip.left}px)`
          : undefined,
      }}
    >
      {order !== null && (
        <span className="pointer-events-none absolute top-0 left-2 -translate-y-full rounded-t-md bg-amber-500 px-1.5 py-0.5 text-xs font-bold text-white">
          V{order}
        </span>
      )}

      {(isDraft || isActive) && (
        <span className="pointer-events-none absolute right-1 bottom-1 rounded bg-slate-900/80 px-1.5 py-0.5 text-xs text-white">
          {Math.round(width)}×{Math.round(height)}
        </span>
      )}

      {canEdit &&
        isActive &&
        RESIZE_HANDLES.map((handle) => (
          <span
            key={handle}
            {...dragProps(handle)}
            className={`absolute size-3 rounded-sm border-2 border-amber-600 bg-white ${HANDLE_STYLE[handle].className}`}
            style={{ cursor: HANDLE_STYLE[handle].cursor }}
          />
        ))}
    </div>
  );
}

/** Vẽ mọi vùng đã khoanh + vùng đang kéo. Ở chế độ khoanh vùng, vùng kéo/đổi cỡ được. */
export function RegionOverlay() {
  const regions = useRegions((state) => state.regions);
  const draft = useRegions((state) => state.draft);
  const isDrawing = useRegions((state) => state.isDrawing);
  const activeRegionId = useRegions((state) => state.activeRegionId);
  useLayoutTick(regions.length > 0 || draft !== null);
  // Phase 7: vùng đã có bản dịch đang hiện trên trang → ẩn khung vàng cho dễ đọc
  // (vào chế độ khoanh vùng thì bản dịch ẩn, khung hiện lại để chỉnh).
  const shown = useShownTranslations();
  const overlayVisible = useTranslation((state) => state.overlayVisible);
  const translatedIds = new Set(
    !isDrawing && overlayVisible ? shown.map((item) => item.region.id) : [],
  );

  return (
    <>
      {regions.map((region, index) =>
        translatedIds.has(region.id) ? null : (
          <RegionBox
            key={region.id}
            region={region}
            order={index + 1}
            isEditable={isDrawing}
            isActive={isDrawing && region.id === activeRegionId}
          />
        ),
      )}
      {draft !== null && (
        <RegionBox
          key={draft.id}
          region={draft}
          order={null}
          isEditable={false}
          isActive={false}
        />
      )}
    </>
  );
}
