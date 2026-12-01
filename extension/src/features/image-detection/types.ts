/**
 * Kiểu dữ liệu cho tính năng phát hiện ảnh (Phase 2).
 * Chỉ chứa type + hằng số → dùng được ở content, popup, background.
 */
import type { PixelAccess } from './pixelAccess';

export interface Size {
  width: number;
  height: number;
}

/** Một ảnh trên trang được coi là "ảnh truyện" (ứng viên để dịch). */
export interface DetectedImage {
  /** Id do MangaLens gán, ổn định trong suốt vòng đời trang (vd. "img-3"). */
  id: string;
  /** URL thực sự đang hiển thị (`currentSrc` — đã tính srcset/<picture>). */
  src: string;
  /** Kích thước gốc của file ảnh (pixel thật). */
  natural: Size;
  /** Kích thước đang vẽ trên trang (CSS px, sau khi CSS co giãn). */
  rendered: Size;
  /** natural.width / rendered.width — >1 nghĩa là ảnh bị thu nhỏ khi hiển thị. */
  scale: number;
  /** Ảnh đến từ origin khác trang. */
  isCrossOrigin: boolean;
  /** Đọc được pixel bằng canvas không (xem pixelAccess.ts). */
  pixelAccess: PixelAccess;
}

/** Lý do một <img> bị loại. */
export type SkipReason = 'not-loaded' | 'broken' | 'placeholder' | 'hidden' | 'too-small';

export interface SkippedImage {
  src: string;
  reason: SkipReason;
}

export interface ScanResult {
  /** Ảnh truyện, theo thứ tự xuất hiện trong DOM (≈ thứ tự đọc từ trên xuống). */
  images: DetectedImage[];
  skipped: SkippedImage[];
  /** Thời gian quét (ms) — để theo dõi hiệu năng trên trang nhiều ảnh. */
  durationMs: number;
}

export const SKIP_REASON_LABEL: Record<SkipReason, string> = {
  'not-loaded': 'chưa tải xong',
  broken: 'lỗi tải',
  placeholder: 'ảnh giữ chỗ',
  hidden: 'bị ẩn',
  'too-small': 'quá nhỏ',
};

/**
 * Ngưỡng lọc "ảnh truyện" — heuristic, có thể chỉnh sau khi thử trên web thật.
 *  - Icon / avatar / nút thường ≤ 64–96px.
 *  - Trang manga thu nhỏ hiếm khi < 100px mỗi cạnh.
 *  - Webtoon có thể bị cắt thành dải ngang mỏng → không đòi cạnh ngắn quá lớn,
 *    mà dùng thêm ngưỡng diện tích.
 */
export const IMAGE_FILTER = {
  /** Cạnh ngắn nhất (CSS px, kích thước hiển thị) tối thiểu. */
  minRenderedSide: 100,
  /** Diện tích hiển thị tối thiểu (CSS px²) ≈ 200 × 200. */
  minRenderedArea: 40_000,
  /**
   * Cạnh ngắn nhất của file ảnh GỐC tối thiểu (pixel thật).
   * Trang lazy-load hay đặt ảnh 1×1 trong suốt rồi kéo giãn bằng CSS
   * cho đúng chỗ, tới khi cuộn tới mới đổi sang ảnh thật → phải loại.
   */
  minNaturalSide: 50,
} as const;

/** Điều gì khiến scanner quét lại (Phase 2.2). */
export type ScanTrigger = 'initial' | 'manual' | 'dom' | 'load' | 'resize';

export const SCAN_TRIGGER_LABEL: Record<ScanTrigger, string> = {
  initial: 'mở panel',
  manual: 'bấm quét lại',
  dom: 'trang thêm/đổi ảnh',
  load: 'ảnh tải xong',
  resize: 'đổi kích thước cửa sổ',
};

/** Thông tin kèm theo mỗi lần quét. */
export interface ScanInfo {
  /** Số thứ tự lần quét (1, 2, 3…) kể từ khi mở panel. */
  scanCount: number;
  /** Các nguyên nhân đã được gộp vào lần quét này. */
  triggers: ScanTrigger[];
}

/** Thống kê thời gian quét — để biết scanner có đủ nhanh trên trang nhiều ảnh không. */
export interface ScanStats {
  lastMs: number;
  avgMs: number;
  maxMs: number;
}
