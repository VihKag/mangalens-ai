import { useEffect, useReducer } from 'react';

/**
 * Buộc component render lại khi trang cuộn / đổi kích thước (tối đa 1 lần/frame),
 * để khung tô viền bám theo vị trí mới của ảnh.
 *
 * Chỉ bật khi `active` = true (có khung cần vẽ) → không tốn gì khi không chọn ảnh.
 * `scroll` nghe ở pha capture để bắt cả khung cuộn bên trong trang (overflow: auto),
 * không chỉ cuộn cả cửa sổ.
 */
export function useLayoutTick(active: boolean): void {
  const [, forceRender] = useReducer((count: number) => count + 1, 0);

  useEffect(() => {
    if (!active) return;
    let frame: number | null = null;
    const onChange = (): void => {
      if (frame !== null) return;
      frame = requestAnimationFrame(() => {
        frame = null;
        forceRender();
      });
    };
    window.addEventListener('scroll', onChange, { capture: true, passive: true });
    window.addEventListener('resize', onChange);
    return () => {
      window.removeEventListener('scroll', onChange, true);
      window.removeEventListener('resize', onChange);
      if (frame !== null) cancelAnimationFrame(frame);
    };
  }, [active]);
}
