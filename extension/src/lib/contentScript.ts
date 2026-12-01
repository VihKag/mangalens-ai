/**
 * Inject content script vào tab đang mở, theo yêu cầu của user.
 *
 * Điều kiện: phải được gọi SAU một thao tác của user (bấm icon/phím tắt)
 * để Chrome cấp quyền `activeTab` cho tab đó. Dùng được từ popup và
 * (ở bước 1.8+) từ background khi nhận phím tắt.
 */
import { browser } from 'wxt/browser';

/** Đường dẫn file content script sau khi build (WXT: entrypoints/content → content-scripts/content.js). */
const CONTENT_SCRIPT_FILE = '/content-scripts/content.js';

export async function getActiveTabId(): Promise<number> {
  // Không cần quyền "tabs": tab.id luôn có; chỉ url/title mới cần quyền.
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
  if (tab?.id === undefined) {
    throw new Error('Không tìm thấy tab đang mở.');
  }
  return tab.id;
}

export async function injectContentScript(tabId: number): Promise<void> {
  await browser.scripting.executeScript({
    target: { tabId }, // chỉ frame chính, không inject vào iframe
    files: [CONTENT_SCRIPT_FILE],
  });
}

/** Chuyển lỗi kỹ thuật của Chrome thành thông báo dễ hiểu. */
export function describeInjectionError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);

  if (/chrome:\/\/|chrome-extension:\/\/|edge:\/\/|about:/i.test(raw)) {
    return 'Chrome không cho extension chạy trên trang hệ thống (chrome://, trang extension...).';
  }
  if (/gallery cannot be scripted|webstore/i.test(raw)) {
    return 'Chrome không cho extension chạy trên Chrome Web Store.';
  }
  if (/file:\/\//i.test(raw) || /Cannot access contents of url "file/i.test(raw)) {
    return 'Trang file cục bộ: bật "Allow access to file URLs" trong chi tiết extension.';
  }
  if (/Cannot access contents of the page|permission/i.test(raw)) {
    return 'Chưa có quyền trên trang này. Hãy mở lại popup bằng icon hoặc Alt+Shift+M rồi thử lại.';
  }
  return `Không kích hoạt được: ${raw}`;
}
