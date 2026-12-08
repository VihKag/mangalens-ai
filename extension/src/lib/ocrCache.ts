/**
 * Cache kết quả OCR (2026-12-08) trong chrome.storage.local — chạy ở background.
 *
 * Vì sao? OCR là bước chậm nhất (phát hiện chữ trên CPU ~3–10 s/trang), còn bản dịch đã có cache
 * (lib/translationCache.ts). Mở lại cùng trang / F5 / quay lại chương cũ → cùng ảnh → đọc chữ ngay.
 *
 * Khoá = SHA-256 của (phiên bản | ngôn ngữ | ĐÚNG từng byte ảnh). Ảnh lệch dù một pixel → khoá khác
 * → OCR lại, nên cache không bao giờ trả nhầm kết quả của ảnh khác. Trúng nhiều nhất khi ảnh lấy
 * thẳng từ file gốc (features/prefetch/fullImage.ts) hoặc trình xem PDF (vẽ lại ra cùng byte);
 * ảnh chụp màn hình chỉ trúng khi cuộn đúng chỗ cũ.
 *
 * Mỗi mục vài KB (danh sách dòng + khung) → giới hạn số mục bằng danh sách chỉ mục, cũ nhất xoá trước.
 */
import { browser } from 'wxt/browser';

import type { OcrResult, SourceLang } from '@/messaging/protocol';

const ENTRY_PREFIX = 'oc:';
const INDEX_KEY = 'ocrCacheIndex';
/** Tăng khi backend OCR đổi cách đọc (model, thứ tự dòng…) → bỏ hết kết quả cũ. */
const VERSION = '1';
export const OCR_CACHE_LIMIT = 300;

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function ocrCacheKey(lang: SourceLang, dataUrl: string): Promise<string> {
  return ENTRY_PREFIX + (await sha256Hex([VERSION, lang, dataUrl].join('\u0000')));
}

export async function readOcrCache(key: string): Promise<OcrResult | undefined> {
  const stored = (await browser.storage.local.get(key)) as Record<string, unknown>;
  const entry = stored[key];
  return typeof entry === 'object' && entry !== null && Array.isArray((entry as OcrResult).lines)
    ? (entry as OcrResult)
    : undefined;
}

export async function writeOcrCache(key: string, result: OcrResult): Promise<void> {
  const { [INDEX_KEY]: rawIndex } = (await browser.storage.local.get(INDEX_KEY)) as Record<string, unknown>;
  const index = Array.isArray(rawIndex) ? (rawIndex as string[]) : [];
  const next = [...index.filter((existing) => existing !== key), key];
  const evicted = next.length > OCR_CACHE_LIMIT ? next.splice(0, next.length - OCR_CACHE_LIMIT) : [];
  await browser.storage.local.set({ [key]: result, [INDEX_KEY]: next });
  if (evicted.length > 0) await browser.storage.local.remove(evicted);
}
