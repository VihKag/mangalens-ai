import { usePrefetch } from '../prefetch';

import { Spinner } from './JobProgress';

/** Một dòng nhỏ dưới tiến trình (2026-12-08): MangaLens đang / đã dịch trước ảnh kế tiếp. */
export function PrefetchStatus() {
  const { armed, current, done } = usePrefetch();
  if (!armed || (current === null && done === 0)) return null;
  return (
    <p className="mt-1.5 flex items-center gap-1.5 px-1 text-[11px] text-slate-500" role="status">
      {current !== null ? <Spinner className="size-3 border-slate-200 border-t-slate-500" /> : <span aria-hidden="true">⚡</span>}
      {current !== null ? 'Đang dịch trước ảnh kế tiếp…' : `Đã dịch trước ${done} ảnh — cuộn tới là có bản dịch`}
    </p>
  );
}
