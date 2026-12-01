import { useCallback, useEffect, useState } from 'react';

import type { WxtStorageItem } from '#imports';

interface UseStorageItemResult<T> {
  /** Giá trị hiện tại (bằng `fallback` cho tới khi đọc xong storage). */
  value: T;
  /** Ghi giá trị mới: cập nhật UI ngay, rồi lưu xuống storage. */
  setValue: (next: T) => Promise<void>;
  /** false trong lúc đang đọc storage lần đầu. */
  isLoaded: boolean;
  /** Thông báo lỗi nếu đọc/ghi storage thất bại. */
  error: string | null;
}

/**
 * React hook nối một WXT storage item với state của component.
 *
 * - Đọc giá trị khi mount.
 * - `watch` để tự cập nhật khi nơi khác (options page, tab khác) đổi giá trị.
 * - `isValid` (tuỳ chọn): giá trị không hợp lệ trong storage → dùng fallback.
 *
 * Lưu ý: truyền `item` và `isValid` là hằng số định nghĩa ngoài component,
 * nếu không effect sẽ chạy lại mỗi lần render.
 */
export function useStorageItem<T, M extends Record<string, unknown>>(
  item: WxtStorageItem<T, M>,
  isValid?: (value: unknown) => value is T,
): UseStorageItemResult<T> {
  const [value, setLocalValue] = useState<T>(item.fallback);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isActive = true; // tránh setState sau khi component đã unmount
    const normalize = (raw: unknown): T => (isValid && !isValid(raw) ? item.fallback : (raw as T));

    item
      .getValue()
      .then((raw) => {
        if (!isActive) return;
        setLocalValue(normalize(raw));
        setIsLoaded(true);
      })
      .catch((err: unknown) => {
        if (!isActive) return;
        setError(`Không đọc được settings: ${String(err)}`);
        setIsLoaded(true);
      });

    const unwatch = item.watch((raw) => {
      if (isActive) setLocalValue(normalize(raw));
    });

    return () => {
      isActive = false;
      unwatch();
    };
  }, [item, isValid]);

  const setValue = useCallback(
    async (next: T) => {
      setLocalValue(next); // optimistic update: UI đổi ngay
      try {
        await item.setValue(next);
        setError(null);
      } catch (err: unknown) {
        setError(`Không lưu được settings: ${String(err)}`);
      }
    },
    [item],
  );

  return { value, setValue, isLoaded, error };
}
