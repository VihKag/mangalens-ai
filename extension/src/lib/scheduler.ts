/**
 * Debounce có giới hạn chờ tối đa (maxWait).
 *
 * - Debounce thường: mỗi lần gọi schedule() lại đếm lại từ đầu → chỉ chạy khi
 *   "yên lặng" đủ `wait` ms. Vấn đề: trang webtoon tải ảnh liên tục (infinite
 *   scroll) có thể không bao giờ yên lặng → không bao giờ quét.
 * - maxWait: kể từ lần schedule() ĐẦU TIÊN, chậm nhất sau `maxWait` ms
 *   thì task chắc chắn chạy.
 *
 * Ví dụ wait=200, maxWait=1000, sự kiện đến mỗi 100ms liên tục:
 *   debounce thường → không chạy lần nào
 *   có maxWait      → chạy ~mỗi 1000ms
 */
export interface Scheduler {
  /** Yêu cầu chạy task (sẽ được gộp với các yêu cầu khác gần đó). */
  schedule: () => void;
  /** Chạy ngay nếu đang có yêu cầu chờ. */
  flush: () => void;
  /** Huỷ yêu cầu đang chờ. */
  cancel: () => void;
}

export function createScheduler(task: () => void, options: { wait: number; maxWait: number }): Scheduler {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let firstRequestAt: number | null = null;

  function reset(): void {
    if (timer !== undefined) clearTimeout(timer);
    timer = undefined;
    firstRequestAt = null;
  }

  function run(): void {
    reset();
    task();
  }

  return {
    schedule() {
      const now = performance.now();
      firstRequestAt ??= now;
      if (timer !== undefined) clearTimeout(timer);
      const untilMaxWait = options.maxWait - (now - firstRequestAt);
      timer = setTimeout(run, Math.max(0, Math.min(options.wait, untilMaxWait)));
    },
    flush() {
      if (timer !== undefined) run();
    },
    cancel: reset,
  };
}
