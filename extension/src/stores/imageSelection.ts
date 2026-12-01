/**
 * Store Zustand cho việc chọn ảnh trên trang (Phase 2.4).
 *
 * Vì sao bây giờ mới cần Zustand (quyết định D11)?
 *  State này được đọc/ghi từ HAI thế giới:
 *   - code DOM thuần (listener mousemove/click trong pickMode.ts — không phải React)
 *   - component React (panel, khung tô viền)
 *  Zustand cho phép cả hai dùng chung một store:
 *   - ngoài React: useImageSelection.getState().toggleSelected(id)
 *   - trong React: useImageSelection((s) => s.selectedIds) → tự render lại khi đổi
 *  Dùng React state/Context thì code DOM thuần không truy cập được.
 */
import { create } from 'zustand';

export interface ImageSelectionState {
  /** Đang ở chế độ chọn ảnh (hover tô viền, click để chọn). */
  isPicking: boolean;
  /** Ảnh đang được rê chuột lên (chỉ có ý nghĩa khi isPicking). */
  hoveredId: string | null;
  /** Ảnh đã chọn, theo THỨ TỰ chọn (để đánh số 1, 2, 3…). */
  selectedIds: string[];
  /** Id các ảnh truyện của lần quét gần nhất — chỉ những ảnh này mới chọn được. */
  detectedIds: ReadonlySet<string>;

  startPicking: () => void;
  stopPicking: () => void;
  setHovered: (id: string | null) => void;
  toggleSelected: (id: string) => void;
  clearSelection: () => void;
  /** Gọi sau mỗi lần quét: cập nhật detectedIds và bỏ chọn ảnh không còn tồn tại. */
  setDetected: (ids: readonly string[]) => void;
}

export const useImageSelection = create<ImageSelectionState>()((set) => ({
  isPicking: false,
  hoveredId: null,
  selectedIds: [],
  detectedIds: new Set(),

  startPicking: () => set({ isPicking: true }),
  stopPicking: () => set({ isPicking: false, hoveredId: null }),
  setHovered: (id) => set((state) => (state.hoveredId === id ? state : { hoveredId: id })),
  toggleSelected: (id) =>
    set((state) => ({
      selectedIds: state.selectedIds.includes(id)
        ? state.selectedIds.filter((selected) => selected !== id)
        : [...state.selectedIds, id],
    })),
  clearSelection: () => set({ selectedIds: [] }),
  setDetected: (ids) =>
    set((state) => {
      const detectedIds = new Set(ids);
      return {
        detectedIds,
        selectedIds: state.selectedIds.filter((id) => detectedIds.has(id)),
        hoveredId: state.hoveredId !== null && detectedIds.has(state.hoveredId) ? state.hoveredId : null,
      };
    }),
}));
