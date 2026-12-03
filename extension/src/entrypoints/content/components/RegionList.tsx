import { useStorageItem } from '@/hooks/useStorageItem';
import { displayModeItem, sourceLangItem, targetLangItem } from '@/storage/settings';
import { useCaptureJob } from '@/stores/captureJob';
import { enterRegionMode } from '@/stores/interactionMode';
import { useOcr } from '@/stores/ocr';
import { useRegions, type Region } from '@/stores/regions';
import { useTranslation } from '@/stores/translation';
import {
  DISPLAY_MODE_INFO,
  DISPLAY_MODES,
  SOURCE_LANG_INFO,
  SOURCE_LANGS,
  TARGET_LANG_INFO,
  TARGET_LANGS,
  isDisplayMode,
  isSourceLang,
  isTargetLang,
} from '@/types/settings';

import { captureAllRegions } from '../captureActions';
import { ocrAllRegions } from '../ocrActions';
import { scrollRegionIntoView } from '../regionCapture';
import { translateAllRegions } from '../translateActions';
import { InpaintControls } from './InpaintControls';
import { RegionItem } from './RegionItem';

/**
 * Danh sách mọi vùng (Phase 3.5 → 4.5): chụp tất cả, đọc chữ tất cả, dịch tất cả (Phase 6), chọn ngôn ngữ truyện,
 * và từng vùng (RegionItem) với chữ OCR sửa được.
 */
export function RegionList() {
  const regions = useRegions((state) => state.regions);
  const captureStatus = useCaptureJob((state) => state.status);
  const ocrStatus = useOcr((state) => state.status);
  const translateStatus = useTranslation((state) => state.status);
  const sourceLang = useStorageItem(sourceLangItem, isSourceLang);
  const targetLang = useStorageItem(targetLangItem, isTargetLang);
  const displayMode = useStorageItem(displayModeItem, isDisplayMode);
  const overlayVisible = useTranslation((state) => state.overlayVisible);

  if (regions.length === 0) return null;
  const isCapturing = captureStatus.kind === 'working';
  const isReading = ocrStatus.kind === 'working';
  const isTranslating = translateStatus.kind === 'working';
  const isBusy = isCapturing || isReading || isTranslating;

  function focusRegion(region: Region) {
    if (!useRegions.getState().isDrawing) enterRegionMode();
    useRegions.getState().setActiveRegion(region.id);
    scrollRegionIntoView(region);
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-1">
        <span className="flex-1 text-xs font-medium text-slate-700">Vùng ({regions.length})</span>
        <button
          type="button"
          onClick={() => void captureAllRegions()}
          disabled={isBusy}
          className="rounded-md bg-slate-800 px-2 py-1 text-xs font-medium text-white hover:bg-slate-900 disabled:cursor-wait disabled:opacity-60"
        >
          {isCapturing ? `Chụp ${captureStatus.done}/${captureStatus.total}…` : '📸 Chụp hết'}
        </button>
        <button
          type="button"
          onClick={() => void ocrAllRegions()}
          disabled={isBusy}
          className="rounded-md bg-brand-600 px-2 py-1 text-xs font-medium text-white hover:bg-brand-700 disabled:cursor-wait disabled:opacity-60"
        >
          {isReading ? `Đọc ${ocrStatus.done}/${ocrStatus.total}…` : '🔤 Đọc hết'}
        </button>
        <button
          type="button"
          onClick={() => void translateAllRegions()}
          disabled={isBusy}
          className="rounded-md bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-700 disabled:cursor-wait disabled:opacity-60"
        >
          {isTranslating ? `Dịch ${translateStatus.total} vùng…` : '🌐 Dịch hết'}
        </button>
      </div>

      <label className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
        Ngôn ngữ truyện
        <select
          value={sourceLang.value}
          onChange={(event) => {
            const next = event.target.value;
            if (isSourceLang(next)) void sourceLang.setValue(next);
          }}
          disabled={!sourceLang.isLoaded || isBusy}
          className="rounded border border-slate-300 bg-white px-1 py-0.5 text-[11px]"
        >
          {SOURCE_LANGS.map((lang) => (
            <option key={lang} value={lang}>
              {SOURCE_LANG_INFO[lang].label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
        Dịch sang
        <select
          value={targetLang.value}
          onChange={(event) => {
            const next = event.target.value;
            if (isTargetLang(next)) void targetLang.setValue(next);
          }}
          disabled={!targetLang.isLoaded || isBusy}
          className="rounded border border-slate-300 bg-white px-1 py-0.5 text-[11px]"
        >
          {TARGET_LANGS.map((lang) => (
            <option key={lang} value={lang} disabled={lang === sourceLang.value}>
              {TARGET_LANG_INFO[lang].label}
            </option>
          ))}
        </select>
      </label>

      <div className="flex items-center justify-between gap-2 text-[11px] text-slate-600">
        <label className="flex items-center gap-1">
          <input
            type="checkbox"
            checked={overlayVisible}
            onChange={(event) => useTranslation.getState().setOverlayVisible(event.target.checked)}
          />
          Hiện bản dịch trên trang
        </label>
        <select
          value={displayMode.value}
          onChange={(event) => {
            const next = event.target.value;
            if (isDisplayMode(next)) void displayMode.setValue(next);
          }}
          disabled={!displayMode.isLoaded}
          aria-label="Cách hiển thị bản dịch"
          title={DISPLAY_MODE_INFO[displayMode.value].hint}
          className="rounded border border-slate-300 bg-white px-1 py-0.5 text-[11px]"
        >
          {DISPLAY_MODES.map((mode) => (
            <option key={mode} value={mode}>
              {DISPLAY_MODE_INFO[mode].label}
            </option>
          ))}
        </select>
      </div>
      {displayMode.value === 'inImage' && <InpaintControls />}

      {captureStatus.kind === 'done' && captureStatus.failed > 0 && (
        <p className="text-[11px] text-red-600">{captureStatus.failed} vùng chụp lỗi</p>
      )}
      {ocrStatus.kind === 'done' && (
        <p className={`text-[11px] ${ocrStatus.failed > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
          Đã đọc chữ {ocrStatus.ok} vùng{ocrStatus.failed > 0 && ` · ${ocrStatus.failed} vùng lỗi`}
        </p>
      )}

      {translateStatus.kind === 'done' && (
        <p className={`text-[11px] ${translateStatus.failed > 0 ? 'text-red-600' : 'text-emerald-700'}`}>
          Đã dịch {translateStatus.ok} vùng ({translateStatus.provider})
          {translateStatus.failed > 0 && ` · ${translateStatus.failed} vùng chưa có chữ`}
        </p>
      )}
      {translateStatus.kind === 'error' && <p className="text-[11px] text-red-600">{translateStatus.message}</p>}

      <ul className="max-h-80 space-y-1 overflow-y-auto">
        {regions.map((region, index) => (
          <RegionItem key={region.id} region={region} order={index + 1} isBusy={isBusy} onFocus={focusRegion} />
        ))}
      </ul>
    </div>
  );
}
