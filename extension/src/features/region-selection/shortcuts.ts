/**
 * Phím tắt trong trang khi panel MangaLens đang mở (Phase 3.6) — hàm THUẦN, có unit test.
 *
 * Vì sao so `event.code` (vd. "KeyR") chứ không so `event.key` ("r")?
 *  - `code` = PHÍM VẬT LÝ trên bàn phím, không phụ thuộc bộ gõ.
 *  - `key`  = KÝ TỰ được gõ ra: đổi theo Shift/Alt, theo kiểu bàn phím, và bị bộ gõ
 *    tiếng Việt (Unikey/EVKey, Telex) can thiệp → không ổn định.
 *
 * Alt+Shift+chữ để tránh đụng phím tắt của trang truyện (thường dùng mũi tên, Space, chữ đơn).
 */

export type ShortcutAction =
  | { type: 'toggle-region-mode' }
  | { type: 'capture-all' }
  | { type: 'ocr-all' }
  | { type: 'translate-all' }
  | { type: 'translate-visible-images' }
  | { type: 'toggle-translations' }
  | { type: 'toggle-panel' }
  | { type: 'delete-active' }
  | { type: 'nudge'; dx: number; dy: number };

/** Những thuộc tính của KeyboardEvent mà bộ so khớp cần (dễ tạo giả trong test). */
export interface KeyInput {
  code: string;
  key: string;
  altKey: boolean;
  shiftKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
}

export interface ShortcutContext {
  /** Đang ở chế độ khoanh vùng. */
  isDrawing: boolean;
  /** Có vùng đang được chỉnh (có 8 điểm nắm). */
  hasActiveRegion: boolean;
}

/** Bước di chuyển vùng bằng phím mũi tên (CSS px). Giữ Shift = bước lớn. */
export const NUDGE_STEP_PX = 1;
export const NUDGE_STEP_LARGE_PX = 10;

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

export function matchShortcut(input: KeyInput, context: ShortcutContext): ShortcutAction | null {
  if (input.ctrlKey || input.metaKey) return null; // để nguyên Ctrl+C, Ctrl+F… của trình duyệt

  if (input.altKey && input.shiftKey) {
    if (input.code === 'KeyR') return { type: 'toggle-region-mode' };
    if (input.code === 'KeyC') return { type: 'capture-all' };
    if (input.code === 'KeyO') return { type: 'ocr-all' };
    if (input.code === 'KeyT') return { type: 'translate-all' };
    if (input.code === 'KeyH') return { type: 'toggle-translations' };
    // A = "ảnh" (Phase 9.3). Không dùng Alt+Shift+I: Chrome trên Windows dành cho "Báo cáo sự cố".
    if (input.code === 'KeyA') return { type: 'translate-visible-images' };
    // N = "thu nhỏ" panel (2026-12-07). Alt+Shift+M đã là phím mở popup của extension.
    if (input.code === 'KeyN') return { type: 'toggle-panel' };
    return null;
  }
  if (input.altKey) return null;

  // Các phím dưới đây CHỈ có tác dụng khi đang chỉnh một vùng — ngoài lúc đó
  // trả về null để trang truyện dùng mũi tên / Delete như bình thường.
  if (!context.isDrawing || !context.hasActiveRegion) return null;

  if (input.key === 'Delete' || input.key === 'Backspace') return { type: 'delete-active' };

  const arrow = ARROWS[input.key];
  if (arrow !== undefined) {
    const step = input.shiftKey ? NUDGE_STEP_LARGE_PX : NUDGE_STEP_PX;
    return { type: 'nudge', dx: arrow[0] * step, dy: arrow[1] * step };
  }
  return null;
}
