/**
 * Theo dõi LIÊN TỤC ảnh nào đang nằm trong khung nhìn (viewport) — Phase 2.3.
 *
 * Vì sao IntersectionObserver mà không nghe sự kiện `scroll`?
 *  - `scroll` bắn hàng chục lần mỗi giây; mỗi lần phải gọi getBoundingClientRect()
 *    cho mọi ảnh → với webtoon 300 ảnh là hàng nghìn phép đo/giây, giật khi cuộn.
 *  - IntersectionObserver do trình duyệt tự tính (ngoài luồng JS chính), chỉ gọi
 *    callback khi một ảnh THỰC SỰ đi vào / ra khỏi màn hình.
 *
 * Danh sách ảnh cần theo dõi đến từ scanner: mỗi lần quét xong gọi sync(ids).
 */
import { getImageElement, getImageId } from './imageRegistry';

export interface VisibilityTracker {
  /** Cập nhật danh sách ảnh cần theo dõi (id theo thứ tự quét). */
  sync: (ids: readonly string[]) => void;
  stop: () => void;
}

export function createVisibilityTracker(onChange: (visibleIds: ReadonlySet<string>) => void): VisibilityTracker {
  const visibleIds = new Set<string>();
  /** id → element đang được observe (cần element để unobserve sau này). */
  const observed = new Map<string, HTMLImageElement>();

  const emit = (): void => onChange(new Set(visibleIds)); // bản sao → React thấy state mới

  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!(entry.target instanceof HTMLImageElement)) continue;
      const id = getImageId(entry.target);
      if (entry.isIntersecting) visibleIds.add(id);
      else visibleIds.delete(id);
    }
    emit();
  });

  return {
    sync(ids) {
      const next = new Set(ids);
      // Ảnh không còn là "ảnh truyện" (bị xoá, bị ẩn…) → ngừng theo dõi.
      for (const [id, element] of observed) {
        if (next.has(id)) continue;
        observer.unobserve(element);
        observed.delete(id);
        visibleIds.delete(id);
      }
      // Ảnh mới → bắt đầu theo dõi. observe() sẽ gọi callback một lần ngay sau đó
      // với trạng thái hiện tại (đang thấy hay không).
      for (const id of next) {
        if (observed.has(id)) continue;
        const element = getImageElement(id);
        if (element === undefined) continue;
        observer.observe(element);
        observed.set(id, element);
      }
      emit();
    },
    stop() {
      observer.disconnect();
      observed.clear();
      visibleIds.clear();
    },
  };
}
