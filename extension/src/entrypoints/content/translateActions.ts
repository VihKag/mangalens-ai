/**
 * Hành động "Dịch" (Phase 6) — dùng chung cho nút 🌐 từng vùng, "Dịch hết" và phím tắt.
 *
 *   1. Vùng nào chưa có chữ OCR (còn hiệu lực) → đọc chữ trước (runOcr, tự chụp nếu cần).
 *   2. Gửi chữ (bản sửa tay nếu có) của các vùng theo THỨ TỰ ĐỌC qua bg:translate.
 *      Dịch một vùng lẻ → kèm tối đa 5 câu gốc của các vùng đứng trước làm ngữ cảnh.
 *   3. Lưu bản dịch (kèm chữ gốc đã dùng) vào stores/translation.ts.
 *
 * Phase 9.2: vùng nhiều bong bóng (chữ gốc có nhiều đoạn cách dòng trống) → mỗi đoạn một mục
 * `vùng#i`, bản dịch các đoạn nối lại bằng dòng trống (features/translation-overlay/blocks.ts).
 *
 * 2026-12-07: cả chuỗi chụp → đọc → dịch là một "lượt" (stores/job.ts): panel hiện tiến trình,
 * bấm Huỷ thì kết quả về sau bị bỏ.
 */
import { collapseResults, expandItems } from '@/features/translation-overlay/blocks';
import { sendToBackground } from '@/messaging/core';
import { sourceLangItem, targetLangItem, translationStyleItem } from '@/storage/settings';
import { endJob, isJobLive, joinJob } from '@/stores/job';
import { freshOcr, useOcr } from '@/stores/ocr';
import { useRegions } from '@/stores/regions';
import { useTranslation } from '@/stores/translation';
import { isSourceLang, isTargetLang, isTranslationStyle, SOURCE_LANG_INFO } from '@/types/settings';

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
  const job = joinJob('translate', regionIds);
  const fail = (message: string) => {
    useTranslation.getState().setStatus({ kind: 'error', message });
    if (job.owner) endJob(job.id, 'error', message);
  };

  // 1. Đọc chữ những vùng chưa có.
  const missingText = regionIds.filter((id) => regionSourceText(id) === undefined);
  if (missingText.length > 0) await runOcr(missingText);
  if (!isJobLive(job.id)) return; // user bấm Huỷ trong lúc chụp / đọc chữ

  // Giữ thứ tự đọc = thứ tự vùng trong danh sách.
  const ordered = useRegions.getState().regions.filter((region) => regionIds.includes(region.id));
  const items = ordered
    .map((region) => ({ id: region.id, text: regionSourceText(region.id) }))
    .filter((item): item is { id: string; text: string } => item.text !== undefined);
  if (items.length === 0) {
    fail('Chưa đọc được chữ của vùng nào để dịch.');
    return;
  }

  const allRegions = useRegions.getState().regions;
  const firstIndex = allRegions.findIndex((region) => region.id === items[0]?.id);
  const context = allRegions
    .slice(Math.max(0, firstIndex - CONTEXT_SIZE), Math.max(0, firstIndex))
    .map((region) => regionSourceText(region.id))
    .filter((text): text is string => text !== undefined && text.trim() !== '');

  const [style, storedLang, storedTarget] = await Promise.all([
    translationStyleItem.getValue(),
    sourceLangItem.getValue(),
    targetLangItem.getValue(),
  ]);
  const lang = isSourceLang(storedLang) ? storedLang : 'ja';
  const targetLang = isTargetLang(storedTarget) ? storedTarget : 'vi';
  if (lang === targetLang) {
    fail(`Truyện đang là ${SOURCE_LANG_INFO[lang].label} — chọn ngôn ngữ "Dịch sang" khác.`);
    return;
  }
  if (!isJobLive(job.id)) return;

  store.setStatus({ kind: 'working', total: items.length });
  try {
    const result = await sendToBackground('bg:translate', {
      lang,
      targetLang,
      style: isTranslationStyle(style) ? style : 'natural',
      items: expandItems(items),
      context,
      ...(options.force === true && { force: true }),
    });
    if (!isJobLive(job.id)) return; // đã huỷ → bỏ bản dịch về muộn
    const merged = collapseResults(
      items.map((item) => item.id),
      result.items,
    );
    let ok = 0;
    for (const item of items) {
      const translated = merged.get(item.id);
      if (translated === undefined) continue;
      useTranslation.getState().setResult(item.id, {
        translation: translated.translation,
        sourceText: item.text,
        provider: translated.fromCache ? 'cache' : result.provider,
        fromCache: translated.fromCache,
        targetLang,
      });
      ok += 1;
    }
    const failed = regionIds.length - ok;
    useTranslation.getState().setStatus({ kind: 'done', ok, failed, provider: result.provider });
    if (job.owner) {
      endJob(job.id, ok === 0 ? 'error' : 'done', `Đã dịch ${ok} vùng (${result.provider})${failed > 0 ? ` · ${failed} vùng chưa có chữ` : ''}`);
    }
  } catch (err: unknown) {
    if (!isJobLive(job.id)) return;
    fail(err instanceof Error ? err.message : String(err));
  }
}

export function translateAllRegions(options: { force?: boolean } = {}): Promise<void> {
  return runTranslate(
    useRegions.getState().regions.map((region) => region.id),
    options,
  );
}
