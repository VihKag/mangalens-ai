import { useRef } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';

import { getImageElement } from '@/features/image-detection/imageRegistry';
import {
  moveRegion,
  resizeRegion,
  type RegionGeometry,
  type ResizeHandle,
} from '@/features/region-selection/geometry';
import { useRegions, type Region } from '@/stores/regions';

/** Cạnh nhỏ nhất (CSS px) khi thu nhỏ vùng — khớp với ngưỡng lúc vẽ vùng. */
const MIN_SIDE_PX = 10;

interface DragSession {
  mode: 'move' | ResizeHandle;
  pointerId: number;
  startClientX: number;
  startClientY: number;
  /** Vị trí vùng lúc bắt đầu kéo (toạ độ tương đối). */
  start: RegionGeometry;
  /** Kích thước ảnh lúc bắt đầu kéo (CSS px) — để đổi px chuột → tỉ lệ ảnh. */
  imageWidth: number;
  imageHeight: number;
}

/**
 * Kéo để di chuyển / đổi cỡ một vùng.
 *
 * Dùng Pointer Capture: sau `setPointerCapture`, mọi pointermove/pointerup của
 * ngón tay/chuột đó đều gửi về CHÍNH phần tử đang kéo — kể cả khi chuột đã chạy
 * ra ngoài phần tử, ra ngoài ảnh. Không cần gắn listener lên window.
 */
export function useRegionDrag(region: Region) {
  const session = useRef<DragSession | null>(null);

  const begin = (mode: DragSession['mode']) => (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0) return;
    const image = getImageElement(region.imageId);
    if (image === undefined) return;
    event.preventDefault(); // không bôi đen chữ
    event.stopPropagation();

    const rect = image.getBoundingClientRect();
    event.currentTarget.setPointerCapture(event.pointerId);
    useRegions.getState().setActiveRegion(region.id);
    session.current = {
      mode,
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      start: { x: region.x, y: region.y, width: region.width, height: region.height },
      imageWidth: rect.width,
      imageHeight: rect.height,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = session.current;
    if (drag === null || event.pointerId !== drag.pointerId) return;
    // Quãng kéo (px) → tỉ lệ so với ảnh.
    const dx = (event.clientX - drag.startClientX) / drag.imageWidth;
    const dy = (event.clientY - drag.startClientY) / drag.imageHeight;
    const next =
      drag.mode === 'move'
        ? moveRegion(drag.start, dx, dy)
        : resizeRegion(drag.start, drag.mode, dx, dy, MIN_SIDE_PX / drag.imageWidth, MIN_SIDE_PX / drag.imageHeight);
    useRegions.getState().updateRegion(region.id, next);
  };

  const end = (event: ReactPointerEvent<HTMLElement>) => {
    const drag = session.current;
    if (drag === null || event.pointerId !== drag.pointerId) return;
    session.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  /** Props gắn vào phần tử kéo được (thân vùng hoặc một điểm nắm). */
  const dragProps = (mode: DragSession['mode']) => ({
    onPointerDown: begin(mode),
    onPointerMove,
    onPointerUp: end,
    onPointerCancel: end,
  });

  return { dragProps };
}
