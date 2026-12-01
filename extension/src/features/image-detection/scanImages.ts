/**
 * Quét các thẻ <img> trên trang và phân loại: ảnh truyện vs bị loại (kèm lý do).
 *
 * Chạy trong content script (đọc trực tiếp DOM của trang). Không sửa DOM.
 *
 * Phạm vi Phase 2.1 — CHƯA xử lý:
 *  - ảnh tải sau (lazy-load, cuộn tới mới có) → Phase 2.2 quét lại tự động
 *  - ảnh nền CSS (background-image), <canvas>, ảnh trong iframe / shadow DOM của trang
 */
import { getImageId } from './imageRegistry';
import { IMAGE_FILTER, type DetectedImage, type ScanInfo, type ScanResult, type SkipReason } from './types';

/** Phân loại một <img>. Trả về lý do bị loại, hoặc null nếu là ảnh truyện. */
function classify(img: HTMLImageElement, rect: DOMRect): SkipReason | null {
  // complete = trình duyệt đã xử lý xong (thành công HOẶC lỗi).
  if (!img.complete) return 'not-loaded';
  // Xong nhưng không có pixel nào → link hỏng / bị chặn.
  if (img.naturalWidth === 0) return 'broken';

  // checkVisibility: false nếu display:none, visibility:hidden, opacity:0
  // (ở chính nó hoặc bất kỳ phần tử cha nào).
  const isVisible = img.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
  if (!isVisible || rect.width === 0 || rect.height === 0) return 'hidden';

  const shortSide = Math.min(rect.width, rect.height);
  if (shortSide < IMAGE_FILTER.minRenderedSide || rect.width * rect.height < IMAGE_FILTER.minRenderedArea) {
    return 'too-small';
  }

  // Hiển thị lớn nhưng file gốc rất nhỏ (vd. GIF 1×1 bị kéo giãn) → ảnh giữ chỗ
  // của lazy-load. Kiểm tra SAU "too-small" để icon nhỏ thật vẫn được gọi là "quá nhỏ".
  if (Math.min(img.naturalWidth, img.naturalHeight) < IMAGE_FILTER.minNaturalSide) return 'placeholder';

  return null;
}

function isCrossOrigin(src: string): boolean {
  try {
    const url = new URL(src, document.baseURI);
    // data: / blob: được tạo ngay trong trang → không bị coi là cross-origin.
    if (url.protocol === 'data:' || url.protocol === 'blob:') return false;
    return url.origin !== window.location.origin;
  } catch {
    return true; // URL lạ → coi như cross-origin cho an toàn
  }
}

export function scanImages(root: ParentNode = document): ScanResult {
  const startedAt = performance.now();
  const images: DetectedImage[] = [];
  const skipped: ScanResult['skipped'] = [];

  // querySelectorAll trả về theo thứ tự DOM → với trang truyện thường trùng thứ tự đọc.
  for (const img of root.querySelectorAll('img')) {
    const src = img.currentSrc || img.src;
    // getBoundingClientRect: vị trí + kích thước đang VẼ (CSS px, tương đối viewport).
    const rect = img.getBoundingClientRect();
    const reason = classify(img, rect);

    if (reason !== null) {
      skipped.push({ src, reason });
      continue;
    }

    images.push({
      id: getImageId(img),
      src,
      natural: { width: img.naturalWidth, height: img.naturalHeight },
      rendered: { width: Math.round(rect.width), height: Math.round(rect.height) },
      scale: Math.round((img.naturalWidth / rect.width) * 100) / 100,
      isCrossOrigin: isCrossOrigin(src),
    });
  }

  return { images, skipped, durationMs: Math.round((performance.now() - startedAt) * 10) / 10 };
}

const LOG_ROW_LIMIT = 50;

/** In kết quả ra Console dạng bảng — tiện kiểm tra khi phát triển. */
export function logScanResult(result: ScanResult, info?: ScanInfo): void {
  const prefix = info ? `#${info.scanCount} (${info.triggers.join(', ')}) ` : '';
  console.groupCollapsed(
    `[MangaLens] Quét ảnh ${prefix}: ${result.images.length} ảnh truyện, ${result.skipped.length} bị loại (${result.durationMs} ms)`,
  );
  // console.table với hàng trăm dòng rất chậm khi DevTools đang mở → chỉ in 50 dòng đầu.
  if (result.images.length > LOG_ROW_LIMIT) {
    console.info(`(chỉ hiện ${LOG_ROW_LIMIT}/${result.images.length} ảnh đầu tiên)`);
  }
  console.table(
    result.images.slice(0, LOG_ROW_LIMIT).map((image) => ({
      id: image.id,
      hiển_thị: `${image.rendered.width}×${image.rendered.height}`,
      gốc: `${image.natural.width}×${image.natural.height}`,
      scale: image.scale,
      cross_origin: image.isCrossOrigin,
      src: image.src.slice(-60),
    })),
  );
  if (result.skipped.length > 0) {
    console.table(result.skipped.slice(0, LOG_ROW_LIMIT).map((s) => ({ lý_do: s.reason, src: s.src.slice(-60) })));
  }
  console.groupEnd();
}
