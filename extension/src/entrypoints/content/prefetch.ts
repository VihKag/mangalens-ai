/**
 * Dịch trước ảnh kế tiếp (2026-12-08).
 *
 * Sau lượt dịch đầu tiên trên trang (user đã thể hiện muốn đọc bản dịch), MangaLens lặng lẽ dịch
 * các ảnh đang hiện chưa dịch + N ảnh kế tiếp (setting `prefetchCount`) theo thứ tự đọc. Cuộn tới
 * là bản dịch đã nằm sẵn trên ảnh (TranslationOverlay vẽ mọi vùng có bản dịch, phần ngoài màn hình
 * bị cắt).
 *
 * Nguyên tắc:
 *  - Chỉ ảnh đọc được FILE GỐC (fullImageActions.ts) — ảnh ngoài màn hình không chụp được.
 *  - Không chen ngang user: đang có lượt user bấm (stores/job.ts) → chờ lượt đó xong rồi mới chạy
 *    bước tiếp; không đụng trạng thái panel (không hiện tiến trình, không báo lỗi — lỗi thì bỏ qua).
 *  - Mỗi ảnh thử một lần mỗi phiên; tuần tự từng ảnh (backend OCR mỗi lúc một ảnh).
 */
import { create } from 'zustand';

import { getImageElement } from '@/features/image-detection/imageRegistry';
import { pickPrefetchTargets, type ImageBox } from '@/features/prefetch/fullImage';
import { collapseResults, expandItems } from '@/features/translation-overlay/blocks';
import { sendToBackground } from '@/messaging/core';
import {
  displayModeItem,
  inpaintTextItem,
  prefetchCountItem,
  sourceLangItem,
  targetLangItem,
  translationStyleItem,
} from '@/storage/settings';
import { useImageSelection } from '@/stores/imageSelection';
import { useJob } from '@/stores/job';
import { useOcr } from '@/stores/ocr';
import { useRegions } from '@/stores/regions';
import { freshTranslation, useTranslation } from '@/stores/translation';
import { isPrefetchCount, isSourceLang, isTargetLang, isTranslationStyle } from '@/types/settings';

import { prepareFullImageRegion } from './fullImageActions';
import { requestInpaint } from './inpaintActions';
import { regionSourceText } from './translateActions';

const CONTEXT_SIZE = 5;
const SCHEDULE_DELAY_MS = 600;

export interface PrefetchState {
  /** Đã có lượt dịch thành công trên trang → được phép dịch trước. */
  armed: boolean;
  /** Ảnh đang dịch trước (id ảnh); null = rảnh. */
  current: string | null;
  /** Số ảnh đã dịch trước xong trong phiên. */
  done: number;
}

export const usePrefetch = create<PrefetchState>()(() => ({ armed: false, current: null, done: 0 }));

/** Ảnh đã thử dịch trước (thành công hay không) — không thử lại trong phiên. */
const attempted = new Set<string>();
let timer: ReturnType<typeof setTimeout> | undefined;
let running = false;
let generation = 0;

/** Chờ tới khi không còn lượt nào của user đang chạy. */
function userIdle(): Promise<void> {
  if (useJob.getState().active === null) return Promise.resolve();
  return new Promise((resolve) => {
    const unsubscribe = useJob.subscribe((state) => {
      if (state.active !== null) return;
      unsubscribe();
      resolve();
    });
  });
}

function imageBoxes(ids: Iterable<string>): ImageBox[] {
  const boxes: ImageBox[] = [];
  for (const id of ids) {
    const rect = getImageElement(id)?.getBoundingClientRect();
    if (rect !== undefined && rect.width > 0 && rect.height > 0) {
      boxes.push({ id, top: rect.top, bottom: rect.bottom, left: rect.left });
    }
  }
  return boxes;
}

/** OCR + dịch một vùng cả ảnh, ghi kết quả vào store như lượt thường (không đụng trạng thái panel). */
async function translateQuietly(regionId: string, gen: number): Promise<boolean> {
  const [storedLang, storedTarget, style, displayMode, inpaintText] = await Promise.all([
    sourceLangItem.getValue(),
    targetLangItem.getValue(),
    translationStyleItem.getValue(),
    displayModeItem.getValue(),
    inpaintTextItem.getValue(),
  ]);
  const lang = isSourceLang(storedLang) ? storedLang : 'ja';
  const targetLang = isTargetLang(storedTarget) ? storedTarget : 'vi';
  if (lang === targetLang) return false;

  if (regionSourceText(regionId) === undefined) {
    await userIdle();
    const capture = useRegions.getState().captures[regionId];
    if (capture === undefined || gen !== generation) return false;
    const result = await sendToBackground('bg:ocrImage', { dataUrl: capture.dataUrl, lang });
    if (gen !== generation || useRegions.getState().captures[regionId]?.capturedAt !== capture.capturedAt) return false;
    useOcr.getState().setResult(regionId, { result, lang, capturedAt: capture.capturedAt });
    if (displayMode === 'inImage' && inpaintText && result.lines.length > 0) {
      requestInpaint([{ regionId, capture, boxes: result.lines.map((line) => line.box) }]);
    }
  }

  const text = regionSourceText(regionId);
  if (text === undefined || text.trim() === '') return false;
  if (freshTranslation(useTranslation.getState().results[regionId], text, targetLang) !== undefined) return true;

  const regions = useRegions.getState().regions;
  const index = regions.findIndex((region) => region.id === regionId);
  const context = regions
    .slice(Math.max(0, index - CONTEXT_SIZE), Math.max(0, index))
    .map((region) => regionSourceText(region.id))
    .filter((source): source is string => source !== undefined && source.trim() !== '');

  await userIdle();
  if (gen !== generation) return false;
  const result = await sendToBackground('bg:translate', {
    lang,
    targetLang,
    style: isTranslationStyle(style) ? style : 'natural',
    items: expandItems([{ id: regionId, text }]),
    context,
  });
  // User đã sửa chữ / OCR lại trong lúc chờ → bản dịch này không còn khớp, bỏ.
  if (gen !== generation || regionSourceText(regionId) !== text) return false;
  const translated = collapseResults([regionId], result.items).get(regionId);
  if (translated === undefined) return false;
  useTranslation.getState().setResult(regionId, {
    translation: translated.translation,
    sourceText: text,
    provider: translated.fromCache ? 'cache' : result.provider,
    fromCache: translated.fromCache,
    targetLang,
  });
  return true;
}

async function prefetchImage(imageId: string, gen: number): Promise<void> {
  usePrefetch.setState({ current: imageId });
  try {
    await userIdle();
    const regionId = await prepareFullImageRegion(imageId);
    if (regionId !== null && (await translateQuietly(regionId, gen))) {
      usePrefetch.setState((state) => ({ done: state.done + 1 }));
    }
  } catch (err: unknown) {
    console.debug('[MangaLens] prefetch skipped', imageId, err);
  } finally {
    if (usePrefetch.getState().current === imageId) usePrefetch.setState({ current: null });
  }
}

async function pump(): Promise<void> {
  if (running) return;
  running = true;
  const gen = generation;
  try {
    while (gen === generation && usePrefetch.getState().armed) {
      const ahead = await prefetchCountItem.getValue();
      const count = isPrefetchCount(ahead) ? ahead : 0;
      // Ảnh user đã khoanh vùng / đã dịch → không dịch trước chồng lên.
      const skip = new Set([...attempted, ...useRegions.getState().regions.map((region) => region.imageId)]);
      const [next] = pickPrefetchTargets(
        imageBoxes(useImageSelection.getState().detectedIds),
        window.innerHeight,
        skip,
        count,
      );
      if (next === undefined) break;
      attempted.add(next);
      await prefetchImage(next, gen);
    }
  } finally {
    running = false;
    // Panel đóng rồi mở lại trong lúc vòng cũ còn chờ một ảnh → vòng mới bị bỏ qua, chạy bù.
    if (gen !== generation) schedulePrefetch();
  }
}

/** Xếp lịch dịch trước (gộp các lần gọi dồn dập khi cuộn / quét lại ảnh). */
export function schedulePrefetch(): void {
  if (!usePrefetch.getState().armed) return;
  clearTimeout(timer);
  timer = setTimeout(() => void pump(), SCHEDULE_DELAY_MS);
}

/** Lượt dịch đầu tiên thành công → bật dịch trước cho trang này. */
export function armPrefetch(): void {
  if (!usePrefetch.getState().armed) usePrefetch.setState({ armed: true });
  schedulePrefetch();
}

/** Panel đóng: dừng dịch trước; kết quả đang về bị bỏ. */
export function stopPrefetch(): void {
  generation += 1;
  clearTimeout(timer);
  attempted.clear();
  usePrefetch.setState({ armed: false, current: null, done: 0 });
}
