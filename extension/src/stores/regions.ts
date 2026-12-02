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

/** Ảnh chụp của một vùng (Phase 3.4). */
export interface RegionCapture {
  /** PNG dạng data URL. */
  dataUrl: string;
  /** Kích thước ảnh (pixel thật của màn hình). */
  width: number;
  height: number;
  /** Tỉ lệ CSS px → pixel ảnh chụp. */
  scale: number;
  /** true nếu chỉ chụp được một phần vùng (phần còn lại bị khung cuộn / màn hình che). */
  partial: boolean;
  capturedAt: number;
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
  /** Ảnh chụp theo id vùng. Vùng bị di chuyển/đổi cỡ → ảnh cũ bị xoá (không còn đúng). */
  captures: Record<string, RegionCapture>;
  /** Đang chụp → giấu toàn bộ UI MangaLens để không lọt vào ảnh chụp màn hình. */
  isCapturing: boolean;
  /** Vùng đang được xem ảnh chụp cỡ lớn (lightbox); null = đóng. */
  previewRegionId: string | null;

  startDrawing: () => void;
  stopDrawing: () => void;
  setDraft: (draft: Region | null) => void;
  /** Lưu vùng đang kéo thành vùng chính thức (và chọn nó làm vùng đang chỉnh). */
  commitDraft: () => void;
  setActiveRegion: (id: string | null) => void;
  /** Thêm vùng tạo sẵn (Phase 9.3 "Dịch ảnh đang thấy") — không chọn làm vùng đang chỉnh. */
  addRegion: (region: Region) => void;
  /** Cập nhật vị trí/kích thước một vùng (khi kéo di chuyển / đổi cỡ). */
  updateRegion: (id: string, geometry: Pick<Region, 'x' | 'y' | 'width' | 'height'>) => void;
  setCapture: (id: string, capture: RegionCapture) => void;
  setCapturing: (isCapturing: boolean) => void;
  setPreview: (id: string | null) => void;
  /** Xoá một vùng (và ảnh chụp của nó). */
  removeRegion: (id: string) => void;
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
  captures: {},
  isCapturing: false,
  previewRegionId: null,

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
  addRegion: (region) => set((state) => ({ regions: [...state.regions, region] })),
  updateRegion: (id, geometry) =>
    set((state) => {
      const { [id]: _staleCapture, ...captures } = state.captures; // vùng đổi → ảnh chụp cũ hết đúng
      return {
        regions: state.regions.map((region) => (region.id === id ? { ...region, ...geometry } : region)),
        captures,
      };
    }),
  setCapture: (id, capture) => set((state) => ({ captures: { ...state.captures, [id]: capture } })),
  setCapturing: (isCapturing) => set({ isCapturing }),
  setPreview: (previewRegionId) => set({ previewRegionId }),
  removeRegion: (id) =>
    set((state) => {
      const { [id]: _removedCapture, ...captures } = state.captures;
      return {
        regions: state.regions.filter((region) => region.id !== id),
        captures,
        activeRegionId: state.activeRegionId === id ? null : state.activeRegionId,
        previewRegionId: state.previewRegionId === id ? null : state.previewRegionId,
      };
    }),
  clearRegions: () => set({ regions: [], draft: null, activeRegionId: null, captures: {}, previewRegionId: null }),
  pruneRegions: (detectedIds) =>
    set((state) => {
      const regions = state.regions.filter((region) => detectedIds.has(region.imageId));
      const keptIds = new Set(regions.map((region) => region.id));
      return {
        regions,
        captures: Object.fromEntries(Object.entries(state.captures).filter(([id]) => keptIds.has(id))),
        previewRegionId: state.previewRegionId !== null && keptIds.has(state.previewRegionId) ? state.previewRegionId : null,
        draft: state.draft !== null && detectedIds.has(state.draft.imageId) ? state.draft : null,
        activeRegionId: regions.some((region) => region.id === state.activeRegionId) ? state.activeRegionId : null,
      };
    }),
}));
