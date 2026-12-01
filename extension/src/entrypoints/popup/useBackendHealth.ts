import { useCallback, useEffect, useState } from 'react';

import { sendToBackground } from '@/messaging/core';
import type { BackendStatus } from '@/types/backend';

interface BackendHealthState {
  status: BackendStatus;
  detail?: string;
}

/**
 * Hỏi background trạng thái backend (message bg:healthCheck) khi popup mở.
 * Popup KHÔNG tự fetch backend — mọi network call đi qua background (quyết định D5).
 */
export function useBackendHealth() {
  const [state, setState] = useState<BackendHealthState>({ status: 'unknown' });

  const refresh = useCallback(async () => {
    setState({ status: 'checking' });
    try {
      const result = await sendToBackground('bg:healthCheck');
      setState({
        status: result.status,
        detail:
          result.status === 'online'
            ? `${result.url} · v${result.version ?? '?'} · ${result.latencyMs ?? '?'} ms`
            : `${result.error ?? 'Lỗi không rõ'} · ${result.url}`,
      });
    } catch (err: unknown) {
      // Lỗi ở tầng messaging (background không trả lời) — khác với backend offline.
      setState({ status: 'offline', detail: `Background không phản hồi: ${String(err)}` });
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { ...state, refresh };
}
