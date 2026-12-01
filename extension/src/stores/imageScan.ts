/**
 * Store Zustand cho KẾT QUẢ QUÉT ẢNH của trang (Phase 2.5).
 *
 * Trước 2.5, kết quả quét nằm trong React state của useImageScan → chỉ panel
 * đọc được. Từ 2.5, handler message `content:getImageStats` (code thường,
 * không phải React) cũng cần đọc → chuyển sang store dùng chung.
 */
import { create } from 'zustand';

import type { ScanInfo, ScanResult, ScanStats } from '@/features/image-detection/types';

export interface ImageScanState {
  result: ScanResult | null;
  info: ScanInfo | null;
  stats: ScanStats | null;
  /** Id các ảnh truyện đang nằm trên màn hình (từ IntersectionObserver). */
  visibleIds: ReadonlySet<string>;

  setScan: (result: ScanResult, info: ScanInfo, stats: ScanStats) => void;
  setVisibleIds: (ids: ReadonlySet<string>) => void;
  reset: () => void;
}

const EMPTY = { result: null, info: null, stats: null, visibleIds: new Set<string>() };

export const useImageScanStore = create<ImageScanState>()((set) => ({
  ...EMPTY,
  setScan: (result, info, stats) => set({ result, info, stats }),
  setVisibleIds: (visibleIds) => set({ visibleIds }),
  reset: () => set(EMPTY),
}));
