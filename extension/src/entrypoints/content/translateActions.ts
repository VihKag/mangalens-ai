/**
 * Hành động "Dịch" (Phase 6) — dùng chung cho nút 🌐 từng vùng, "Dịch hết" và phím tắt.
 *
 *   1. Vùng nào chưa có chữ OCR (còn hiệu lực) → đọc chữ trước (runOcr, tự chụp nếu cần).
 *   2. Gửi chữ (bản sửa tay nếu có) của các vùng theo THỨ TỰ ĐỌC qua bg:translate.
 *      Dịch một vùng lẻ → kèm tối đa 5 câu gốc của các vùng đứng trước làm ngữ cảnh.
 *   3. Lưu bản dịch (kèm chữ gốc đã dùng) vào stores/translation.ts.
 */
import { sendToBackground } from '@/messaging/core';
import { sourceLangItem, translationStyleItem } from '@/storage/settings';
import { freshOcr, useOcr } from '@/stores/ocr';
import { useRegions } from '@/stores/regions';
import { useTranslation } from '@/stores/translation';
import { isSourceLang, isTranslationStyle } from '@/types/settings';

import { runOcr } from './ocrActions';

const CONTEXT_SIZE = 5;

/** Chữ gốc hiện tại của một vùng: bản sửa tay > kết quả OCR còn hiệu lực; undefined nếu chưa có. */
export function regionSourceText(regionId: string): string | undefined {
  const ocrState = useOcr.getState();
  const capture = useRegions.getState().captures[regionId];
  const ocr = freshOcr(ocrState.results[regionId], capture);
  if (ocr === undefined) return undefined;
  return ocrState.edits[regionId] ?? ocr.result.text;
}

export async function runTranslate(regionIds: readonly string[], options: { force?: boolean } = {}): Promise<void> {
  const store = useTranslation.getState();
  if (regionIds.length === 0 || store.status.kind === 'working') return;

  // 1. Đọc chữ những vùng chưa có.
  const missingText = regionIds.filter((id) => regionSourceText(id) === undefined);
  if (missingText.length > 0) await runOcr(missingText);

  // Giữ thứ tự đọc = thứ tự vùng trong danh sách.
  const ordered = useRegions.getState().regions.filter((region) => regionIds.includes(region.id));
  const items = ordered
    .map((region) => ({ id: region.id, text: regionSourceText(region.id) }))
    .filter((item): item is { id: string; text: string } => item.text !== undefined);
  if (items.length === 0) {
    store.setStatus({ kind: 'error', message: 'Chưa đọc được chữ của vùng nào để dịch.' });
    return;
  }

  const allRegions = useRegions.getState().regions;
  const firstIndex = allRegions.findIndex((region) => region.id === items[0]?.id);
  const context = allRegions
    .slice(Math.max(0, firstIndex - CONTEXT_SIZE), Math.max(0, firstIndex))
    .map((region) => regionSourceText(region.id))
    .filter((text): text is string => text !== undefined && text.trim() !== '');

  const [style, lang] = await Promise.all([translationStyleItem.getValue(), sourceLangItem.getValue()]);

  store.setStatus({ kind: 'working', total: items.length });
  try {
    const result = await sendToBackground('bg:translate', {
      lang: isSourceLang(lang) ? lang : 'ja',
      style: isTranslationStyle(style) ? style : 'natural',
      items,
      context,
      ...(options.force === true && { force: true }),
    });
    const sourceById = new Map(items.map((item) => [item.id, item.text]));
    let ok = 0;
    for (const item of result.items) {
      const sourceText = sourceById.get(item.id);
      if (sourceText === undefined) continue;
      useTranslation.getState().setResult(item.id, {
        translation: item.translation,
        sourceText,
        provider: item.fromCache ? 'cache' : result.provider,
        fromCache: item.fromCache,
      });
      ok += 1;
    }
    useTranslation.getState().setStatus({ kind: 'done', ok, failed: regionIds.length - ok, provider: result.provider });
  } catch (err: unknown) {
    useTranslation.getState().setStatus({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
  }
}

export function translateAllRegions(options: { force?: boolean } = {}): Promise<void> {
  return runTranslate(
    useRegions.getState().regions.map((region) => region.id),
    options,
  );
}
