import { useEffect } from 'react';

import { startPickMode } from '@/features/image-selection/pickMode';
import { startRegionMode } from '@/features/region-selection/regionMode';
import { useStorageItem } from '@/hooks/useStorageItem';
import { panelMinimizedItem, translationStyleItem } from '@/storage/settings';
import { useImageSelection } from '@/stores/imageSelection';
import { useRegions } from '@/stores/regions';
import { TRANSLATION_STYLE_INFO, isTranslationStyle } from '@/types/settings';

import { CaptureLightbox } from './components/CaptureLightbox';
import { ImageHighlights } from './components/ImageHighlights';
import { JobProgress } from './components/JobProgress';
import { MiniPanel } from './components/MiniPanel';
import { PrefetchStatus } from './components/PrefetchStatus';
import { RegionControls } from './components/RegionControls';
import { RegionOverlay } from './components/RegionOverlay';
import { ScanSummary } from './components/ScanSummary';
import { SelectionControls } from './components/SelectionControls';
import { TranslationOverlay } from './components/TranslationOverlay';
import { isOwnUi } from './constants';
import { useImageScan } from './useImageScan';
import { usePrefetchTriggers } from './usePrefetchTriggers';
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
 * 2026-12-07: tiến trình lượt đang chạy ở đầu panel (JobProgress); thu nhỏ panel thành viên thuốc
 * ở góc (MiniPanel, nút – hoặc Alt+Shift+N) — bản dịch và khung vùng trên trang vẫn hiện bình thường.
 */
const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';

export function ContentApp({ onClose }: ContentAppProps) {
  // Content script cũng đọc được chrome.storage → dùng lại đúng hook của popup.
  const style = useStorageItem(translationStyleItem, isTranslationStyle);
  const scan = useImageScan();
  usePrefetchTriggers();
  useRegionShortcuts();
  const isPicking = useImageSelection((state) => state.isPicking);
  const isDrawing = useRegions((state) => state.isDrawing);
  const minimized = useStorageItem(panelMinimizedItem, isBoolean);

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

      {!minimized.isLoaded ? null : minimized.value ? (
        <MiniPanel onExpand={() => void minimized.setValue(false)} />
      ) : (
        <div
          role="dialog"
          aria-label="MangaLens AI"
          className="fixed right-4 bottom-4 z-[2147483647] flex max-h-[calc(100vh-32px)] w-80 flex-col rounded-xl border border-slate-200 bg-white font-sans text-sm text-slate-800 shadow-lg"
        >
          {/* Phần đầu không cuộn: tiến trình luôn nhìn thấy dù danh sách vùng dài. */}
          <div className="shrink-0 px-4 pt-4">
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
                onClick={() => void minimized.setValue(true)}
                aria-label="Thu nhỏ MangaLens"
                title="Thu nhỏ (Alt+Shift+N)"
                className="flex size-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                –
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Đóng MangaLens"
                title="Đóng"
                className="flex size-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-800"
              >
                ✕
              </button>
            </div>
            <JobProgress />
            <PrefetchStatus />
          </div>

          <div className="min-h-0 overflow-y-auto px-4 pb-4">
            <ScanSummary onRescan={scan.rescanNow} />

            <SelectionControls />

            <RegionControls />

            <dl className="mt-3 flex justify-between text-xs">
              <dt className="text-slate-500">Phong cách dịch</dt>
              <dd className="font-medium">{TRANSLATION_STYLE_INFO[style.value].label}</dd>
            </dl>
          </div>
        </div>
      )}
      <CaptureLightbox />
    </div>
  );
}
