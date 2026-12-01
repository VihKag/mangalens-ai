/**
 * Theo dõi trang và TỰ quét lại ảnh khi có thay đổi (Phase 2.2).
 *
 * Ba nguồn tín hiệu:
 *  1. MutationObserver  — trang thêm/xoá <img>, hoặc đổi src/srcset
 *                         (infinite scroll, SPA chuyển chương, lazy-load kiểu data-src → src)
 *  2. sự kiện `load`/`error` của <img> — ảnh lazy tải xong (hoặc lỗi)
 *  3. `resize` của cửa sổ — kích thước hiển thị đổi → scale đổi
 *
 * Mọi tín hiệu đi qua scheduler (debounce + maxWait) → 50 ảnh tải xong liên tiếp
 * chỉ gây ra 1–2 lần quét, không phải 50.
 */
import { createScheduler } from '@/lib/scheduler';

import { scanImages } from './scanImages';
import type { ScanInfo, ScanResult, ScanTrigger } from './types';

export interface ImageWatcher {
  /** Quét ngay (bỏ qua debounce), vd. khi user bấm "Quét lại". */
  rescanNow: () => void;
  /** Ngừng theo dõi, gỡ mọi listener. */
  stop: () => void;
}

export interface WatchOptions {
  /** Chờ "yên lặng" bao lâu (ms) trước khi quét. */
  wait: number;
  /** Tối đa bao lâu (ms) kể từ tín hiệu đầu tiên thì bắt buộc quét. */
  maxWait: number;
}

const DEFAULT_OPTIONS: WatchOptions = { wait: 200, maxWait: 1000 };

/** Node này có phải <img>, hoặc chứa <img> bên trong không? */
function containsImage(node: Node): boolean {
  if (node instanceof HTMLImageElement) return true;
  return node instanceof Element && node.querySelector('img') !== null;
}

/** Chỉ quan tâm thay đổi liên quan tới ảnh — bỏ qua mọi thay đổi DOM khác (rất nhiều). */
function isImageMutation(record: MutationRecord): boolean {
  if (record.type === 'attributes') {
    // <source srcset> nằm trong <picture> cũng quyết định ảnh nào được hiển thị.
    return record.target instanceof HTMLImageElement || record.target instanceof HTMLSourceElement;
  }
  for (const node of record.addedNodes) if (containsImage(node)) return true;
  for (const node of record.removedNodes) if (containsImage(node)) return true;
  return false;
}

export function watchImages(
  onScan: (result: ScanResult, info: ScanInfo) => void,
  options: WatchOptions = DEFAULT_OPTIONS,
): ImageWatcher {
  const pendingTriggers = new Set<ScanTrigger>();
  let scanCount = 0;

  function runScan(): void {
    const triggers = [...pendingTriggers];
    pendingTriggers.clear();
    scanCount += 1;
    onScan(scanImages(), { scanCount, triggers });
  }

  const scheduler = createScheduler(runScan, options);

  function request(trigger: ScanTrigger): void {
    pendingTriggers.add(trigger);
    scheduler.schedule();
  }

  // 1. DOM thay đổi
  const observer = new MutationObserver((records) => {
    if (records.some(isImageMutation)) request('dom');
  });
  observer.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['src', 'srcset'],
  });

  // 2. Ảnh tải xong / lỗi. Sự kiện `load` của <img> KHÔNG nổi bọt (bubble) lên document,
  //    nên phải nghe ở pha capture (tham số thứ 3 = true) mới bắt được.
  const onImageEvent = (event: Event): void => {
    if (event.target instanceof HTMLImageElement) request('load');
  };
  document.addEventListener('load', onImageEvent, true);
  document.addEventListener('error', onImageEvent, true);

  // 3. Đổi kích thước cửa sổ
  const onResize = (): void => request('resize');
  window.addEventListener('resize', onResize);

  // Lần quét đầu tiên: chạy ngay, không chờ.
  pendingTriggers.add('initial');
  runScan();

  return {
    rescanNow() {
      scheduler.cancel(); // gộp luôn các tín hiệu đang chờ vào lần quét này
      pendingTriggers.add('manual');
      runScan();
    },
    stop() {
      observer.disconnect();
      document.removeEventListener('load', onImageEvent, true);
      document.removeEventListener('error', onImageEvent, true);
      window.removeEventListener('resize', onResize);
      scheduler.cancel();
    },
  };
}
