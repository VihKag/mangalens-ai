import { useEffect } from 'react';

import { startPickMode } from '@/features/image-selection/pickMode';
import { startRegionMode } from '@/features/region-selection/regionMode';
import { useStorageItem } from '@/hooks/useStorageItem';
import { translationStyleItem } from '@/storage/settings';
import { useImageSelection } from '@/stores/imageSelection';
import { useRegions } from '@/stores/regions';
import { TRANSLATION_STYLE_INFO, isTranslationStyle } from '@/types/settings';

import { CaptureLightbox } from './components/CaptureLightbox';
import { ImageHighlights } from './components/ImageHighlights';
import { RegionControls } from './components/RegionControls';
import { RegionOverlay } from './components/RegionOverlay';
import { ScanSummary } from './components/ScanSummary';
import { SelectionControls } from './components/SelectionControls';
import { TranslationOverlay } from './components/TranslationOverlay';
import { isOwnUi } from './constants';
import { useImageScan } from './useImageScan';
import { useRegionShortcuts } from './useRegionShortcuts';

interface ContentAppProps {
  /** Gỡ UI khỏi trang (do index.tsx truyền vào). */
  onClose: () => void;
}

/**
 * UI của MangaLens trên trang web, nằm trong Shadow DOM.
 * Phase 2.4: quét ảnh tự động + chế độ chọn ảnh (hover tô viền, click chọn).
 * Phase 3.1: chế độ khoanh vùng (kéo chuột trên ảnh).
 * Phase 7: bản dịch vẽ lên trang (TranslationOverlay).
 */
export function ContentApp({ onClose }: ContentAppProps) {
  // Content script cũng đọc được chrome.storage → dùng lại đúng hook của popup.
  const style = useStorageItem(translationStyleItem, isTranslationStyle);
  const scan = useImageScan();
  useRegionShortcuts();
  const isPicking = useImageSelection((state) => state.isPicking);
  const isDrawing = useRegions((state) => state.isDrawing);

  // Bật listener chuột/bàn phím CHỈ khi đang ở chế độ chọn; tắt chế độ → gỡ listener.
  useEffect(() => {
    if (!isPicking) return;
    return startPickMode({ isOwnUi });
  }, [isPicking]);

  // Chế độ khoanh vùng: tương tự, chỉ gắn listener khi đang bật.
  useEffect(() => {
    if (!isDrawing) return;
    return startRegionMode({ isOwnUi });
  }, [isDrawing]);

  // Đóng panel (unmount) → thoát mọi chế độ để không còn chặn chuột của trang.
  useEffect(
    () => () => {
      useImageSelection.getState().stopPicking();
      useRegions.getState().stopDrawing();
    },
    [],
  );

  // Đang chụp màn hình → giấu TOÀN BỘ UI (khung vùng, panel) để không lọt vào ảnh chụp.
  // visibility: hidden được kế thừa xuống mọi phần tử con, kể cả phần tử position: fixed.
  const isCapturing = useRegions((state) => state.isCapturing);

  return (
    <div className={isCapturing ? 'invisible' : undefined}>
      <ImageHighlights />
      <RegionOverlay />
      <TranslationOverlay />

      <div
        role="dialog"
        aria-label="MangaLens AI"
        className="fixed right-4 bottom-4 z-[2147483647] max-h-[calc(100vh-32px)] w-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 font-sans text-sm text-slate-800 shadow-lg"
      >
        <div className="flex items-center gap-2">
          <div
            aria-hidden="true"
            className="flex size-7 items-center justify-center rounded-lg bg-brand-600 text-xs font-bold text-white"
          >
            ML
          </div>
          <p className="flex-1 font-semibold">MangaLens AI</p>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng MangaLens"
            className="flex size-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800"
          >
            ✕
          </button>
        </div>

        <ScanSummary onRescan={scan.rescanNow} />

        <SelectionControls />

        <RegionControls />

        <dl className="mt-3 flex justify-between text-xs">
          <dt className="text-slate-500">Phong cách dịch</dt>
          <dd className="font-medium">{TRANSLATION_STYLE_INFO[style.value].label}</dd>
        </dl>
      </div>
      <CaptureLightbox />
    </div>
  );
}
