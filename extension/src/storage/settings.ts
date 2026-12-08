/**
 * Các "storage item" cho settings, dùng WXT storage (bọc quanh chrome.storage).
 *
 * Vì sao `sync:`? chrome.storage.sync tự đồng bộ giữa các máy Chrome cùng tài khoản
 * (giới hạn ~100KB tổng, 8KB/item) — hợp với settings nhỏ.
 * Dữ liệu lớn (cache dịch, dictionary) sẽ dùng IndexedDB ở Phase 5.
 *
 * Mọi context (popup, options, content, background) import từ file này
 * → chỉ có MỘT nơi định nghĩa key + giá trị mặc định.
 */
import { storage } from '#imports';

import { DEFAULT_BACKEND_URL } from '@/lib/backendUrl';
import type { SourceLang, TargetLang } from '@/messaging/protocol';
import {
  DEFAULT_DISPLAY_MODE,
  DEFAULT_PREFETCH_COUNT,
  DEFAULT_SOURCE_LANG,
  DEFAULT_TARGET_LANG,
  DEFAULT_TRANSLATION_STYLE,
  type DisplayMode,
  type TranslationStyle,
} from '@/types/settings';

export const translationStyleItem = storage.defineItem<TranslationStyle>('sync:translationStyle', {
  fallback: DEFAULT_TRANSLATION_STYLE,
  // Khi đổi cấu trúc dữ liệu sau này, tăng version + thêm migrations.
  version: 1,
});

export const displayModeItem = storage.defineItem<DisplayMode>('sync:displayMode', {
  fallback: DEFAULT_DISPLAY_MODE,
  version: 1,
});

export const backendUrlItem = storage.defineItem<string>('sync:backendUrl', {
  fallback: DEFAULT_BACKEND_URL,
  version: 1,
});

/**
 * Token của backend trên cloud (header X-MangaLens-Token, D49). Lưu `local:` (chỉ máy này, không
 * đồng bộ qua tài khoản Chrome); rỗng = không gửi.
 */
export const backendTokenItem = storage.defineItem<string>('local:backendToken', {
  fallback: '',
  version: 1,
});

export const sourceLangItem = storage.defineItem<SourceLang>('sync:sourceLang', {
  fallback: DEFAULT_SOURCE_LANG,
  version: 1,
});

/** Ngôn ngữ bản dịch (2026-12-03), mặc định tiếng Việt. */
export const targetLangItem = storage.defineItem<TargetLang>('sync:targetLang', {
  fallback: DEFAULT_TARGET_LANG,
  version: 1,
});

/** Phase 8: chế độ "Trong ảnh" xoá chữ gốc (inpainting ở backend) thay vì che nền trắng. */
export const inpaintTextItem = storage.defineItem<boolean>('sync:inpaintText', {
  fallback: true,
  version: 1,
});

/**
 * Từ điển tên riêng (văn bản, xem lib/glossary.ts). Lưu ở `local:` (≈10 MB) chứ không
 * phải `sync:` (8 KB/mục) vì từ điển có thể dài.
 */
export const glossaryItem = storage.defineItem<string>('local:glossary', {
  fallback: '',
  version: 1,
});

/**
 * Panel trên trang đang thu nhỏ thành viên thuốc ở góc (2026-12-07). `local:` vì là trạng thái
 * giao diện của máy này, không phải cài đặt; nhớ giữa các trang để mở trang mới vẫn gọn như lúc rời.
 */
export const panelMinimizedItem = storage.defineItem<boolean>('local:panelMinimized', {
  fallback: false,
  version: 1,
});

/**
 * Dịch trước (2026-12-08): sau lần dịch đầu tiên trên trang, tự dịch thêm N ảnh kế tiếp trong lúc
 * user đang đọc → cuộn tới là có bản dịch. 0 = tắt. Mỗi ảnh tốn một lượt OCR + một request dịch.
 */
export const prefetchCountItem = storage.defineItem<number>('sync:prefetchCount', {
  fallback: DEFAULT_PREFETCH_COUNT,
  version: 1,
});

/** Xoá toàn bộ settings → mọi item quay về `fallback`. */
export async function resetAllSettings(): Promise<void> {
  await Promise.all([
    translationStyleItem.removeValue(),
    displayModeItem.removeValue(),
    backendUrlItem.removeValue(),
    backendTokenItem.removeValue(),
    sourceLangItem.removeValue(),
    targetLangItem.removeValue(),
    inpaintTextItem.removeValue(),
    prefetchCountItem.removeValue(),
  ]);
}
