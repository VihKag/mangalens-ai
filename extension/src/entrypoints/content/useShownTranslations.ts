import { useStorageItem } from '@/hooks/useStorageItem';
import { targetLangItem } from '@/storage/settings';
import { freshOcr, useOcr, type RegionOcr } from '@/stores/ocr';
import { useRegions, type Region, type RegionCapture } from '@/stores/regions';
import { freshTranslation, useTranslation } from '@/stores/translation';
import { isTargetLang } from '@/types/settings';

export interface ShownTranslation {
  region: Region;
  order: number;
  /** Bản dịch đang hiện (bản sửa tay nếu có). */
  text: string;
  ocr: RegionOcr;
  /** Ảnh chụp đã dùng để OCR (Phase 8: ảnh này được xoá chữ). */
  capture: RegionCapture;
  /** Ảnh chụp chỉ có một phần vùng → toạ độ dòng OCR không khớp cả vùng. */
  partialCapture: boolean;
}

/**
 * Các vùng có bản dịch CÒN HIỆU LỰC để vẽ lên trang (Phase 7): OCR còn khớp ảnh chụp,
 * bản dịch còn khớp chữ gốc hiện tại (D34), chữ dịch không rỗng.
 */
export function useShownTranslations(): ShownTranslation[] {
  const regions = useRegions((state) => state.regions);
  const captures = useRegions((state) => state.captures);
  const ocrResults = useOcr((state) => state.results);
  const ocrEdits = useOcr((state) => state.edits);
  const translations = useTranslation((state) => state.results);
  const translationEdits = useTranslation((state) => state.edits);
  const targetLang = useStorageItem(targetLangItem, isTargetLang).value;

  const shown: ShownTranslation[] = [];
  regions.forEach((region, index) => {
    const capture = captures[region.id];
    const ocr = freshOcr(ocrResults[region.id], capture);
    if (ocr === undefined || capture === undefined) return;
    const sourceText = ocrEdits[region.id] ?? ocr.result.text;
    const translation = freshTranslation(translations[region.id], sourceText, targetLang);
    if (translation === undefined) return;
    const text = (translationEdits[region.id] ?? translation.translation).trim();
    if (text === '') return;
    shown.push({ region, order: index + 1, text, ocr, capture, partialCapture: capture.partial });
  });
  return shown;
}
