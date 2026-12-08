import { browser } from 'wxt/browser';

import { activateTab } from '@/background/activateTab';
import { captureRegions } from '@/background/captureRegion';
import { fetchImage } from '@/background/fetchImage';
import { checkBackendHealth } from '@/background/healthCheck';
import { inpaintImage } from '@/background/inpaint';
import { ocrImage } from '@/background/ocr';
import { openPdfViewer } from '@/background/pdf';
import { translate } from '@/background/translate';
import { registerHandlers } from '@/messaging/core';

/** Tên lệnh phím tắt — phải khớp với `commands` trong wxt.config.ts. */
const ACTIVATE_COMMAND = 'activate-page';

/**
 * Background service worker.
 *
 * QUY TẮC MV3: mọi listener phải được đăng ký ĐỒNG BỘ ngay khi worker khởi động
 * (không đặt sau await). Worker bị tắt khi rảnh ~30s; khi có sự kiện mới, Chrome
 * khởi động lại worker và chỉ gửi sự kiện cho listener đã đăng ký ở lượt chạy đầu.
 * → Không lưu state trong biến global; cần giữ gì thì lưu chrome.storage.
 */
export default defineBackground(() => {
  registerHandlers({
    'bg:healthCheck': () => checkBackendHealth(),
    'bg:activateTab': ({ tabId }) => activateTab(tabId),
    // sender.tab = tab của content script gửi yêu cầu → chụp đúng cửa sổ đó.
    'bg:captureRegions': (request, sender) => captureRegions(request, sender),
    'bg:ocrImage': (request) => ocrImage(request),
    'bg:translate': (request) => translate(request),
    'bg:inpaint': (request) => inpaintImage(request),
    'bg:fetchImage': (request) => fetchImage(request),
    'bg:openPdf': async ({ url }, sender) => {
      if (sender.tab?.id === undefined) throw new Error('Không xác định được tab PDF.');
      await openPdfViewer(sender.tab.id, url);
      return undefined;
    },
  });

  // Phím tắt kích hoạt trực tiếp (không mở popup). Nhấn phím tắt cũng cấp activeTab.
  browser.commands.onCommand.addListener((command, tab) => {
    if (command !== ACTIVATE_COMMAND || tab?.id === undefined) return;
    const tabId = tab.id;

    activateTab(tabId).then(
      () => clearErrorBadge(tabId),
      (err: unknown) => showErrorBadge(tabId, err instanceof Error ? err.message : String(err)),
    );
  });

  console.info('[MangaLens] background ready', { version: browser.runtime.getManifest().version });
});

/** Không có popup để hiện lỗi → dùng badge "!" trên icon + tooltip. */
function showErrorBadge(tabId: number, message: string): void {
  console.warn('[MangaLens] activate failed:', message);
  void browser.action.setBadgeBackgroundColor({ tabId, color: '#dc2626' });
  void browser.action.setBadgeText({ tabId, text: '!' });
  void browser.action.setTitle({ tabId, title: `MangaLens AI — ${message}` });
}

function clearErrorBadge(tabId: number): void {
  void browser.action.setBadgeText({ tabId, text: '' });
  void browser.action.setTitle({ tabId, title: 'MangaLens AI' });
}
