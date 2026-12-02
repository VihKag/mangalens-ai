/**
 * Cache bản dịch (Phase 5.3) trong chrome.storage.local.
 *
 * Vì sao cần? Free tier giới hạn số request/phút và token/ngày. Đọc lại cùng chương,
 * cùng bong bóng → lấy bản dịch cũ ngay, không tốn quota.
 *
 * Khoá = SHA-256 của (ngôn ngữ | phong cách | từ điển liên quan | chữ gốc):
 * đổi phong cách hay từ điển → khoá khác → dịch lại cho đúng.
 *
 * Vì sao storage.local mà chưa dùng IndexedDB (D6)? Mỗi mục chỉ vài trăm byte,
 * storage.local (≈10 MB) đủ cho hàng chục nghìn câu và API đơn giản hơn nhiều.
 * Giới hạn số mục bằng một danh sách chỉ mục (cũ nhất bị xoá trước).
 */
import { browser } from 'wxt/browser';

import type { GlossaryEntry } from '@/messaging/protocol';

const ENTRY_PREFIX = 'tc:';
const INDEX_KEY = 'translationCacheIndex';
export const CACHE_LIMIT = 3000;

interface CacheEntry {
  translation: string;
  provider: string;
  at: number;
}

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function cacheKey(lang: string, style: string, glossary: readonly GlossaryEntry[], text: string): Promise<string> {
  const glossaryPart = glossary.map((entry) => `${entry.source}=${entry.target}`).join('|');
  return ENTRY_PREFIX + (await sha256Hex([lang, style, glossaryPart, text.trim()].join('\u0000')));
}

export async function readCache(keys: readonly string[]): Promise<Map<string, CacheEntry>> {
  if (keys.length === 0) return new Map();
  const stored = (await browser.storage.local.get([...keys])) as Record<string, CacheEntry | undefined>;
  const found = new Map<string, CacheEntry>();
  for (const key of keys) {
    const entry = stored[key];
    if (entry !== undefined && typeof entry.translation === 'string') found.set(key, entry);
  }
  return found;
}

export async function writeCache(entries: ReadonlyMap<string, CacheEntry>): Promise<void> {
  if (entries.size === 0) return;
  const { [INDEX_KEY]: rawIndex } = (await browser.storage.local.get(INDEX_KEY)) as Record<string, unknown>;
  const index = Array.isArray(rawIndex) ? (rawIndex as string[]) : [];

  // Đưa khoá mới/vừa dùng xuống cuối danh sách; cắt bớt đầu nếu vượt giới hạn.
  const keys = [...entries.keys()];
  const next = [...index.filter((key) => !entries.has(key)), ...keys];
  const evicted = next.length > CACHE_LIMIT ? next.splice(0, next.length - CACHE_LIMIT) : [];

  await browser.storage.local.set({ ...Object.fromEntries(entries), [INDEX_KEY]: next });
  if (evicted.length > 0) await browser.storage.local.remove(evicted);
}
