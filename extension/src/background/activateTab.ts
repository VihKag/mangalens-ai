import { browser } from 'wxt/browser';

import { isPdfUrl, VIEWER_PATH } from '@/features/pdf/pdfUrl';
import { describeInjectionError, injectContentScript } from '@/lib/contentScript';
import { sendToExtensionPages, sendToTab } from '@/messaging/core';
import type { ActivateTabResult } from '@/messaging/protocol';

import { openPdfViewer } from './pdf';

/**
 * Kích hoạt MangaLens trên một tab:
 *   1. Hỏi content script "có ở đó không?" (content:ping).
 *   2. Có → chỉ cần hiện lại UI (content:show).
 *   3. Không (lỗi "Receiving end does not exist") → inject content script.
 *
 * Yêu cầu: tab đã được cấp activeTab (user vừa bấm icon / phím tắt).
 */
export async function activateTab(tabId: number): Promise<ActivateTabResult> {
  // URL đọc được nhờ activeTab (user vừa bấm icon / phím tắt).
  const url = await browser.tabs.get(tabId).then(
    (tab) => tab.url,
    () => undefined,
  );
  if (url?.startsWith(browser.runtime.getURL(VIEWER_PATH))) {
    await sendToExtensionPages('content:showViewerPanel', { tabId }).catch(() => undefined);
    return { action: 'shown' };
  }
  if (isPdfUrl(url)) {
    await openPdfViewer(tabId, url as string);
    return { action: 'pdf' };
  }

  const isAlreadyInjected = await sendToTab(tabId, 'content:ping').then(
    () => true,
    () => false,
  );

  if (isAlreadyInjected) {
    await sendToTab(tabId, 'content:show');
    return { action: 'shown' };
  }

  try {
    await injectContentScript(tabId);
  } catch (err: unknown) {
    // Ném lỗi đã "dịch" sang tiếng Việt → registerHandlers gửi nguyên văn về popup.
    throw new Error(describeInjectionError(err));
  }
  return { action: 'injected' };
}
