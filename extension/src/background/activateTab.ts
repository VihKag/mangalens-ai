import { describeInjectionError, injectContentScript } from '@/lib/contentScript';
import { sendToTab } from '@/messaging/core';
import type { ActivateTabResult } from '@/messaging/protocol';

/**
 * Kích hoạt MangaLens trên một tab:
 *   1. Hỏi content script "có ở đó không?" (content:ping).
 *   2. Có → chỉ cần hiện lại UI (content:show).
 *   3. Không (lỗi "Receiving end does not exist") → inject content script.
 *
 * Yêu cầu: tab đã được cấp activeTab (user vừa bấm icon / phím tắt).
 */
export async function activateTab(tabId: number): Promise<ActivateTabResult> {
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
