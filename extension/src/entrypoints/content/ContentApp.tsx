import { useEffect } from 'react';

import { startPickMode } from '@/features/image-selection/pickMode';
import { useStorageItem } from '@/hooks/useStorageItem';
import { translationStyleItem } from '@/storage/settings';
import { useImageSelection } from '@/stores/imageSelection';
import { TRANSLATION_STYLE_INFO, isTranslationStyle } from '@/types/settings';

import { ImageHighlights } from './components/ImageHighlights';
import { ScanSummary } from './components/ScanSummary';
import { SelectionControls } from './components/SelectionControls';
import { isOwnUi } from './constants';
import { useImageScan } from './useImageScan';

interface ContentAppProps {
  /** Gỡ UI khỏi trang (do index.tsx truyền vào). */
  onClose: () => void;
}

/**
 * UI của MangaLens trên trang web, nằm trong Shadow DOM.
 * Phase 2.4: quét ảnh tự động + chế độ chọn ảnh (hover tô viền, click chọn).
 */
export function ContentApp({ onClose }: ContentAppProps) {
  // Content script cũng đọc được chrome.storage → dùng lại đúng hook của popup.
  const style = useStorageItem(translationStyleItem, isTranslationStyle);
  const scan = useImageScan();
  const isPicking = useImageSelection((state) => state.isPicking);

  // Bật listener chuột/bàn phím CHỈ khi đang ở chế độ chọn; tắt chế độ → gỡ listener.
  useEffect(() => {
    if (!isPicking) return;
    return startPickMode({ isOwnUi });
  }, [isPicking]);

  // Đóng panel (unmount) → thoát chế độ chọn để không còn chặn click của trang.
  useEffect(() => () => useImageSelection.getState().stopPicking(), []);

  return (
    <>
      <ImageHighlights />

      <div
        role="dialog"
        aria-label="MangaLens AI"
        className="fixed right-4 bottom-4 z-[2147483647] w-72 rounded-xl border border-slate-200 bg-white p-4 font-sans text-sm text-slate-800 shadow-lg"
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

        <ScanSummary
          result={scan.result}
          info={scan.info}
          stats={scan.stats}
          visibleIds={scan.visibleIds}
          onRescan={scan.rescanNow}
        />

        <SelectionControls />

        <dl className="mt-3 flex justify-between text-xs">
          <dt className="text-slate-500">Phong cách dịch</dt>
          <dd className="font-medium">{TRANSLATION_STYLE_INFO[style.value].label}</dd>
        </dl>
      </div>
    </>
  );
}
