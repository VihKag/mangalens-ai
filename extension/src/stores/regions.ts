/**
 * Store Zustand cho các VÙNG khoanh trên ảnh (Phase 3).
 *
 * Toạ độ vùng lưu dạng TƯƠNG ĐỐI so với khung hiển thị của ảnh (0 → 1):
 *   x = 0.25 nghĩa là cạnh trái vùng nằm ở 25% chiều rộng ảnh.
 * Vì sao không lưu pixel màn hình? Khi cuộn trang, đổi cỡ cửa sổ hay zoom, ảnh
 * di chuyển/co giãn → pixel màn hình đổi, nhưng "25% chiều rộng ảnh" thì không.
 * Mỗi lần vẽ, ta nhân tỉ lệ với khung hiện tại của ảnh → vùng luôn bám đúng chỗ.
 * (Phase 3.3 sẽ thêm hàm đổi sang device px cho captureVisibleTab và natural px.)
 */
import { create } from 'zustand';

export interface Region {
  id: string;
  /** Ảnh chứa vùng (id từ imageRegistry). */
  imageId: string;
  /** Toạ độ tương đối 0–1 so với khung hiển thị của ảnh. */
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RegionState {
  /** Đang ở chế độ khoanh vùng. */
  isDrawing: boolean;
  /** Các vùng đã khoanh, theo thứ tự tạo. */
  regions: Region[];
  /** Vùng đang kéo dở (chưa thả chuột). */
  draft: Region | null;
  /** Vùng đang được chỉnh (hiện 8 điểm nắm). Chỉ có ý nghĩa khi isDrawing. */
  activeRegionId: string | null;

  startDrawing: () => void;
  stopDrawing: () => void;
  setDraft: (draft: Region | null) => void;
  /** Lưu vùng đang kéo thành vùng chính thức (và chọn nó làm vùng đang chỉnh). */
  commitDraft: () => void;
  setActiveRegion: (id: string | null) => void;
  /** Cập nhật vị trí/kích thước một vùng (khi kéo di chuyển / đổi cỡ). */
  updateRegion: (id: string, geometry: Pick<Region, 'x' | 'y' | 'width' | 'height'>) => void;
  clearRegions: () => void;
  /** Sau mỗi lần quét: xoá vùng thuộc ảnh không còn trên trang. */
  pruneRegions: (detectedIds: ReadonlySet<string>) => void;
}

let regionCounter = 0;

/** Tạo id vùng mới, vd. "r-3". */
export function nextRegionId(): string {
  regionCounter += 1;
  return `r-${regionCounter}`;
}

export const useRegions = create<RegionState>()((set) => ({
  isDrawing: false,
  regions: [],
  draft: null,
  activeRegionId: null,

  startDrawing: () => set({ isDrawing: true }),
  stopDrawing: () => set({ isDrawing: false, draft: null, activeRegionId: null }),
  setDraft: (draft) => set({ draft }),
  commitDraft: () =>
    set((state) =>
      state.draft === null
        ? state
        : { regions: [...state.regions, state.draft], draft: null, activeRegionId: state.draft.id },
    ),
  setActiveRegion: (activeRegionId) => set({ activeRegionId }),
  updateRegion: (id, geometry) =>
    set((state) => ({
      regions: state.regions.map((region) => (region.id === id ? { ...region, ...geometry } : region)),
    })),
  clearRegions: () => set({ regions: [], draft: null, activeRegionId: null }),
  pruneRegions: (detectedIds) =>
    set((state) => {
      const regions = state.regions.filter((region) => detectedIds.has(region.imageId));
      return {
        regions,
        draft: state.draft !== null && detectedIds.has(state.draft.imageId) ? state.draft : null,
        activeRegionId: regions.some((region) => region.id === state.activeRegionId) ? state.activeRegionId : null,
      };
    }),
}));
