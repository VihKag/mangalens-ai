import { useCallback, useEffect, useState } from 'react';

import { getActiveTabId } from '@/lib/contentScript';
import { sendToTab } from '@/messaging/core';
import type { PageImageStats } from '@/messaging/protocol';

export type PageImageStatsState =
  | { kind: 'loading' }
  /** Tab chưa có content script (chưa kích hoạt, hoặc trang chrome:// không cho chạy). */
  | { kind: 'inactive' }
  | { kind: 'ready'; stats: PageImageStats }
  | { kind: 'error'; message: string };

/** Lỗi Chrome trả về khi tab không có ai nghe message. */
function isNoReceiverError(err: unknown): boolean {
  return err instanceof Error && /Receiving end does not exist|Could not establish connection/i.test(err.message);
}

/**
 * Popup hỏi content script của tab đang mở: "trang có bao nhiêu ảnh?"
 *
 * Gửi THẲNG popup → content (chrome.tabs.sendMessage), không qua background:
 * đây không phải network call nên không vi phạm quyết định D5.
 */
export function usePageImageStats() {
  const [state, setState] = useState<PageImageStatsState>({ kind: 'loading' });

  const refresh = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      const tabId = await getActiveTabId();
      const stats = await sendToTab(tabId, 'content:getImageStats');
      setState({ kind: 'ready', stats });
    } catch (err: unknown) {
      setState(
        isNoReceiverError(err)
          ? { kind: 'inactive' }
          : { kind: 'error', message: err instanceof Error ? err.message : String(err) },
      );
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { state, refresh };
}
