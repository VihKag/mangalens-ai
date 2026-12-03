/**
 * bg:translate (Phase 5.3): tra cache → gửi phần chưa có lên backend POST /translate → lưu cache.
 */
import { relevantGlossary, parseGlossary } from '@/lib/glossary';
import { cacheKey, readCache, writeCache } from '@/lib/translationCache';
import type { TranslateRequest, TranslateResult } from '@/messaging/protocol';
import { glossaryItem } from '@/storage/settings';

import { backendFetch } from './backendClient';

/** Dịch nhiều bong bóng một lúc trên free tier có thể mất 10–30 s. */
export const TRANSLATE_TIMEOUT_MS = 60_000;
/**
 * Backend nhận tối đa 50 mục/request; từ 9.2 mỗi bong bóng là một mục nên "Dịch hết" dễ vượt.
 * Chia lô 40 mục; lô sau mang theo vài câu gốc cuối của lô trước làm ngữ cảnh.
 */
export const MAX_ITEMS_PER_REQUEST = 40;
const CARRY_CONTEXT = 5;

interface BackendTranslateResponse {
  items: { id: string; translation: string }[];
  provider: string;
  model: string;
  elapsedMs: number;
}

function isBackendResponse(value: unknown): value is BackendTranslateResponse {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Partial<BackendTranslateResponse>;
  return (
    Array.isArray(v.items) &&
    v.items.every((item) => typeof item?.id === 'string' && typeof item.translation === 'string') &&
    typeof v.provider === 'string'
  );
}

async function callBackend(body: object): Promise<BackendTranslateResponse> {
  let response: Response;
  try {
    ({ response } = await backendFetch('/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TRANSLATE_TIMEOUT_MS),
    }));
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      throw new Error(`Dịch quá ${TRANSLATE_TIMEOUT_MS / 1000} giây — free tier có thể đang chậm, thử lại sau.`);
    }
    throw new Error('Không kết nối được backend (chưa chạy?). Chạy: cd backend → .venv\\Scripts\\python -m app');
  }
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const detail = typeof (data as { detail?: unknown } | null)?.detail === 'string' ? (data as { detail: string }).detail : '';
    if (response.status === 503) throw new Error(detail || 'Backend chưa có API key cho LLM.');
    if (response.status === 404) throw new Error('Backend chưa có API dịch — cập nhật backend lên bản mới nhất.');
    throw new Error(`Dịch lỗi ${response.status}${detail ? `: ${detail}` : ''}`);
  }
  if (!isBackendResponse(data)) throw new Error('Phản hồi dịch không đúng định dạng.');
  return data;
}

export async function translate(request: TranslateRequest): Promise<TranslateResult> {
  const started = performance.now();
  const glossary = relevantGlossary(
    parseGlossary(await glossaryItem.getValue()).entries,
    request.items.map((item) => item.text),
  );

  // 1. Tra cache (trừ khi user bấm "dịch lại").
  // Đích tiếng Việt giữ khoá cũ (cache có sẵn vẫn dùng được); đích khác → khoá riêng "ja>en".
  const targetLang = request.targetLang ?? 'vi';
  const keyLang = targetLang === 'vi' ? request.lang : `${request.lang}>${targetLang}`;
  const keys = await Promise.all(request.items.map((item) => cacheKey(keyLang, request.style, glossary, item.text)));
  const cached = request.force === true ? new Map() : await readCache(keys);

  const results = new Map<string, { translation: string; fromCache: boolean }>();
  const missing: { id: string; text: string; key: string }[] = [];
  request.items.forEach((item, index) => {
    const key = keys[index] ?? '';
    const hit = cached.get(key);
    if (item.text.trim() === '') results.set(item.id, { translation: '', fromCache: false });
    else if (hit !== undefined) results.set(item.id, { translation: hit.translation, fromCache: true });
    else missing.push({ ...item, key });
  });

  // 2. Gửi phần còn thiếu lên backend MỘT lần (giữ thứ tự đọc).
  let provider = 'cache';
  let model = '';
  let context = request.context ?? [];
  for (let start = 0; start < missing.length; start += MAX_ITEMS_PER_REQUEST) {
    const chunk = missing.slice(start, start + MAX_ITEMS_PER_REQUEST);
    const response = await callBackend({
      lang: request.lang,
      targetLang,
      style: request.style,
      items: chunk.map(({ id, text }) => ({ id, text })),
      glossary,
      context,
    });
    provider = response.provider;
    model = response.model;
    const byId = new Map(response.items.map((item) => [item.id, item.translation]));
    const toCache = new Map<string, { translation: string; provider: string; at: number }>();
    for (const item of chunk) {
      const translation = byId.get(item.id) ?? '';
      results.set(item.id, { translation, fromCache: false });
      if (translation !== '') toCache.set(item.key, { translation, provider, at: Date.now() });
    }
    // 3. Lưu cache sau mỗi lô (lô sau lỗi thì lô trước vẫn không phải dịch lại).
    await writeCache(toCache);
    context = chunk.slice(-CARRY_CONTEXT).map((item) => item.text);
  }

  return {
    items: request.items.map((item) => ({ id: item.id, ...(results.get(item.id) ?? { translation: '', fromCache: false }) })),
    provider,
    model,
    elapsedMs: Math.round(performance.now() - started),
  };
}
