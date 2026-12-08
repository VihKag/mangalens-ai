/**
 * Kiểu dữ liệu cho settings của MangaLens AI.
 * File này chỉ chứa type + hằng số — KHÔNG gọi API của Chrome,
 * nên dùng được ở mọi nơi (popup, options, content, background).
 */
import type { SourceLang, TargetLang } from '@/messaging/protocol';

/** Danh sách phong cách dịch. `as const` giúp TypeScript hiểu đây là tuple cố định. */
export const TRANSLATION_STYLES = ['natural', 'casual', 'formal', 'literal', 'manga'] as const;

/** 'natural' | 'casual' | 'formal' | 'literal' | 'manga' — suy ra từ mảng ở trên. */
export type TranslationStyle = (typeof TRANSLATION_STYLES)[number];

export const DEFAULT_TRANSLATION_STYLE: TranslationStyle = 'natural';

/** Nhãn hiển thị cho UI. `Record` bắt buộc phải có đủ mọi style — thiếu là lỗi compile. */
export const TRANSLATION_STYLE_INFO: Record<TranslationStyle, { label: string; hint: string }> = {
  natural: { label: 'Tự nhiên', hint: 'Câu thoại trôi chảy như người Việt nói.' },
  casual: { label: 'Thân mật', hint: 'Đời thường, nhiều khẩu ngữ.' },
  formal: { label: 'Trang trọng', hint: 'Lịch sự, ít tiếng lóng.' },
  literal: { label: 'Sát nghĩa', hint: 'Bám sát câu gốc, phục vụ học ngôn ngữ.' },
  manga: { label: 'Manga / Anime', hint: 'Giữ sắc thái và cách xưng hô kiểu truyện tranh.' },
};

/**
 * Type guard: kiểm tra giá trị đọc từ storage có hợp lệ không.
 * Storage có thể chứa dữ liệu cũ/sai (do phiên bản trước hoặc do sửa tay),
 * nên không được tin tưởng mù quáng.
 */
export function isTranslationStyle(value: unknown): value is TranslationStyle {
  return typeof value === 'string' && (TRANSLATION_STYLES as readonly string[]).includes(value);
}

/** Cách hiển thị bản dịch trên trang (Phase 7). */
export const DISPLAY_MODES = ['popup', 'inImage'] as const;

export type DisplayMode = (typeof DISPLAY_MODES)[number];

// 2026-12-03: mặc định vẽ đè lên bong bóng (user: "dịch và hiển thị đè lên bóng chat").
export const DEFAULT_DISPLAY_MODE: DisplayMode = 'inImage';

export const DISPLAY_MODE_INFO: Record<DisplayMode, { label: string; hint: string; available: boolean }> = {
  popup: {
    label: 'Popup',
    hint: 'Hiện bản dịch trong một khung nổi ngay dưới vùng đã chọn, không che ảnh.',
    available: true,
  },
  inImage: {
    label: 'Trong ảnh',
    hint: 'Xoá chữ gốc và vẽ bản dịch đè lên bong bóng thoại (cỡ chữ tự co cho vừa).',
    available: true,
  },
};

export function isDisplayMode(value: unknown): value is DisplayMode {
  return typeof value === 'string' && (DISPLAY_MODES as readonly string[]).includes(value);
}

/** Ngôn ngữ chữ trong truyện (đầu vào OCR, Phase 4.4). */
export const SOURCE_LANGS: readonly SourceLang[] = ['ja', 'ko', 'zh', 'en'];

export const DEFAULT_SOURCE_LANG: SourceLang = 'ja';

export const SOURCE_LANG_INFO: Record<SourceLang, { label: string; hint: string }> = {
  ja: { label: 'Tiếng Nhật (manga)', hint: 'Đọc được cả chữ dọc.' },
  ko: { label: 'Tiếng Hàn (manhwa / webtoon)', hint: 'Hangul.' },
  zh: { label: 'Tiếng Trung (manhua)', hint: 'Giản thể và phồn thể.' },
  en: { label: 'Tiếng Anh (comic)', hint: 'Chữ Latin.' },
};

export function isSourceLang(value: unknown): value is SourceLang {
  return typeof value === 'string' && (SOURCE_LANGS as readonly string[]).includes(value);
}

/** Ngôn ngữ bản dịch (2026-12-03). Dịch chéo được, miễn khác ngôn ngữ truyện. */
export const TARGET_LANGS: readonly TargetLang[] = ['vi', 'en', 'ja', 'ko', 'zh'];

export const DEFAULT_TARGET_LANG: TargetLang = 'vi';

export const TARGET_LANG_INFO: Record<TargetLang, { label: string }> = {
  vi: { label: 'Tiếng Việt' },
  en: { label: 'Tiếng Anh' },
  ja: { label: 'Tiếng Nhật' },
  ko: { label: 'Tiếng Hàn' },
  zh: { label: 'Tiếng Trung (giản thể)' },
};

export function isTargetLang(value: unknown): value is TargetLang {
  return typeof value === 'string' && (TARGET_LANGS as readonly string[]).includes(value);
}

/** Số ảnh dịch trước (2026-12-08). */
export const PREFETCH_COUNT_OPTIONS = [0, 1, 2, 3, 5] as const;
export const DEFAULT_PREFETCH_COUNT = 2;

export function isPrefetchCount(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 10;
}
