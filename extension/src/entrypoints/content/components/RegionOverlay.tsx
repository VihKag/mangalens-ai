import { getImageElement } from "@/features/image-detection/imageRegistry";
import {
  RESIZE_HANDLES,
  type ResizeHandle,
} from "@/features/region-selection/geometry";
import { getVisibleBox } from "@/features/image-selection/visibleRect";
import { REGION_STAGE_LABEL, regionStage } from "@/features/progress/progress";
import { useJob } from "@/stores/job";
import { freshOcr, useOcr } from "@/stores/ocr";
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
  /** Vùng đang được xử lý trong lượt hiện tại (2026-12-07): vạch quét + nhãn "Đang dịch…" ngay trên ảnh. */
  busyLabel?: string | undefined;
}

/**
 * Vẽ một vùng: đổi toạ độ tương đối (0–1) → toạ độ màn hình theo khung HIỆN TẠI
 * của ảnh, rồi cắt (clip-path) theo phần ảnh đang nhìn thấy.
 */
function RegionBox({ region, order, isEditable, isActive, busyLabel }: RegionBoxProps) {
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

      {busyLabel !== undefined && (
        <span className="pointer-events-none absolute inset-0 overflow-hidden">
          <span className="ml-scan" />
          <span className="absolute top-1/2 left-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center gap-1.5 rounded-full bg-slate-900/80 px-2.5 py-1 text-xs whitespace-nowrap text-white shadow">
            <span className="inline-block size-3 animate-spin rounded-full border-2 border-white/40 border-t-white" />
            {busyLabel}
          </span>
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

  // Lượt đang chạy: vùng nào đang ở bước nào → nhãn chờ ngay trên ảnh, người đọc không phải nhìn panel.
  const job = useJob((state) => state.active);
  const captures = useRegions((state) => state.captures);
  const ocrResults = useOcr((state) => state.results);
  const shownIds = new Set(shown.map((item) => item.region.id));
  const busyLabelOf = (region: Region): string | undefined => {
    if (job === null || !job.regionIds.includes(region.id)) return undefined;
    const capture = captures[region.id];
    const stage = regionStage(job.kind, {
      hasCapture: capture !== undefined,
      hasOcr: freshOcr(ocrResults[region.id], capture) !== undefined,
      hasTranslation: shownIds.has(region.id),
    });
    return stage === null ? undefined : REGION_STAGE_LABEL[stage];
  };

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
            busyLabel={busyLabelOf(region)}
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
