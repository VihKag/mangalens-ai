import { useEffect } from 'react';

import { getImageElement } from '@/features/image-detection/imageRegistry';
import { moveRegion } from '@/features/region-selection/geometry';
import { matchShortcut, type ShortcutAction } from '@/features/region-selection/shortcuts';
import { panelMinimizedItem } from '@/storage/settings';
import { enterRegionMode } from '@/stores/interactionMode';
import { useRegions } from '@/stores/regions';
import { useTranslation } from '@/stores/translation';

import { captureAllRegions } from './captureActions';
import { translateVisibleImages } from './imageActions';
import { ocrAllRegions } from './ocrActions';
import { translateAllRegions } from './translateActions';

/** Đang gõ chữ (ô input, textarea, vùng soạn thảo) → không bắt phím tắt. */
function isTyping(event: KeyboardEvent): boolean {
  // composedPath()[0] = phần tử THẬT nhận phím, kể cả khi nằm trong Shadow DOM.
  const target = event.composedPath()[0];
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
}

function runAction(action: ShortcutAction): void {
  const store = useRegions.getState();
  switch (action.type) {
    case 'toggle-region-mode':
      if (store.isDrawing) store.stopDrawing();
      else enterRegionMode();
      return;
    case 'capture-all':
      void captureAllRegions();
      return;
    case 'ocr-all':
      void ocrAllRegions();
      return;
    case 'translate-all':
      void translateAllRegions();
      return;
    case 'translate-visible-images':
      void translateVisibleImages();
      return;
    case 'toggle-translations': {
      const translation = useTranslation.getState();
      translation.setOverlayVisible(!translation.overlayVisible);
      return;
    }
    case 'toggle-panel':
      void panelMinimizedItem.getValue().then((minimized) => panelMinimizedItem.setValue(!minimized));
      return;
    case 'delete-active':
      if (store.activeRegionId !== null) store.removeRegion(store.activeRegionId);
      return;
    case 'nudge': {
      const region = store.regions.find((candidate) => candidate.id === store.activeRegionId);
      const image = region === undefined ? undefined : getImageElement(region.imageId);
      if (region === undefined || image === undefined) return;
      const rect = image.getBoundingClientRect();
      // px → tỉ lệ ảnh, rồi dùng lại moveRegion (đã kẹp trong ảnh).
      store.updateRegion(region.id, moveRegion(region, action.dx / rect.width, action.dy / rect.height));
      return;
    }
  }
}

/**
 * Phím tắt trong trang khi panel đang mở (Phase 3.6):
 *   Alt+Shift+R  bật/tắt khoanh vùng      Alt+Shift+C  chụp tất cả     Alt+Shift+O  đọc chữ tất cả
 *   Alt+Shift+T  dịch tất cả (Phase 6)       Alt+Shift+H  ẩn/hiện bản dịch trên trang (Phase 7)
 *   Alt+Shift+A  dịch ảnh đang thấy (Phase 9.3)     Alt+Shift+N  thu nhỏ / mở rộng panel (2026-12-07)
 *   Delete       xoá vùng đang chỉnh       ← ↑ → ↓      dịch vùng 1 px (Shift: 10 px)
 */
export function useRegionShortcuts(): void {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.repeat && event.altKey) return; // giữ Alt+Shift+R không bật/tắt liên tục
      if (isTyping(event)) return;
      const { isDrawing, activeRegionId } = useRegions.getState();
      const action = matchShortcut(event, { isDrawing, hasActiveRegion: activeRegionId !== null });
      if (action === null) return;
      // Phím đã được MangaLens dùng → chặn trang (vd. mũi tên sẽ không cuộn trang).
      event.preventDefault();
      event.stopImmediatePropagation();
      runAction(action);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);
}
