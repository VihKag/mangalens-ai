/**
 * Mở PDF trong trình xem của MangaLens (2026-12-03).
 *
 * Background tải file NGAY khi user kích hoạt (activeTab vừa cấp quyền trên origin của tab PDF),
 * cất vào Cache Storage rồi chuyển tab sang /pdf-viewer.html?id=…. Tải không được (vd. file://
 * khi chưa bật "Allow access to file URLs") → mở trình xem với ?file=<url>: trang đó thử tải lại,
 * không được thì cho chọn file từ máy.
 */
import { browser } from 'wxt/browser';

import { pdfNameFromUrl, VIEWER_PATH } from '@/features/pdf/pdfUrl';
import { savePdf } from '@/lib/pdfStore';

export function viewerUrl(params: Record<string, string>): string {
  return `${browser.runtime.getURL(VIEWER_PATH)}?${new URLSearchParams(params).toString()}`;
}

export async function openPdfViewer(tabId: number, url: string): Promise<void> {
  let target: string;
  try {
    const response = await fetch(url, { credentials: 'include' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const id = await savePdf(await response.blob(), pdfNameFromUrl(url));
    target = viewerUrl({ id, src: url });
  } catch {
    target = viewerUrl({ file: url });
  }
  await browser.tabs.update(tabId, { url: target });
}
