import type { HealthCheckResult } from '@/messaging/protocol';
import { backendUrlItem } from '@/storage/settings';

const TIMEOUT_MS = 3000;

/**
 * Gọi GET {backendUrl}/health. Chạy trong background:
 * nhờ host_permissions http://127.0.0.1/* nên không bị CORS chặn.
 * Backend Python (Phase 4) sẽ trả 200 ở endpoint này.
 */
export async function checkBackendHealth(): Promise<HealthCheckResult> {
  const baseUrl = await backendUrlItem.getValue();
  const url = `${baseUrl}/health`;
  const startedAt = performance.now();

  try {
    const response = await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) {
      return { status: 'offline', url, error: `Backend trả về HTTP ${response.status}` };
    }
    return { status: 'online', url, latencyMs: Math.round(performance.now() - startedAt) };
  } catch (err: unknown) {
    const isTimeout = err instanceof DOMException && err.name === 'TimeoutError';
    return {
      status: 'offline',
      url,
      error: isTimeout ? `Quá ${TIMEOUT_MS / 1000}s không phản hồi` : 'Không kết nối được (backend chưa chạy?)',
    };
  }
}
