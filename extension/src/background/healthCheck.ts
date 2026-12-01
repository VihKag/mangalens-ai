import type { HealthCheckResult } from '@/messaging/protocol';

import { backendFetch } from './backendClient';

const TIMEOUT_MS = 3000;
/** Giá trị `service` mà backend MangaLens trả về ở /health (backend/app/api/health.py). */
const EXPECTED_SERVICE = 'mangalens-backend';

function isMangaLensHealth(body: unknown): body is { service: string; version?: string } {
  return typeof body === 'object' && body !== null && (body as { service?: unknown }).service === EXPECTED_SERVICE;
}

/**
 * Gọi GET {backendUrl}/health. Chạy trong background:
 * nhờ host_permissions http://127.0.0.1/* nên không bị CORS chặn.
 *
 * Không chỉ xem HTTP 200: còn kiểm tra body đúng là backend MangaLens — nếu cổng
 * đang bị một chương trình KHÁC chiếm (vd. server của dự án khác cũng ở cổng 8000)
 * thì báo rõ thay vì "Đã kết nối" sai.
 */
export async function checkBackendHealth(): Promise<HealthCheckResult> {
  const startedAt = performance.now();
  let url = '';

  try {
    const result = await backendFetch('/health', {
      method: 'GET',
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    url = result.url;
    const { response } = result;
    if (!response.ok) {
      return {
        status: 'offline',
        url,
        error: `HTTP ${response.status} — cổng này có thể đang chạy chương trình khác, không phải backend MangaLens`,
      };
    }
    const body: unknown = await response.json().catch(() => null);
    if (!isMangaLensHealth(body)) {
      return { status: 'offline', url, error: 'Cổng này đang chạy chương trình khác, không phải backend MangaLens' };
    }
    return {
      status: 'online',
      url,
      latencyMs: Math.round(performance.now() - startedAt),
      ...(body.version !== undefined && { version: body.version }),
    };
  } catch (err: unknown) {
    const isTimeout = err instanceof DOMException && err.name === 'TimeoutError';
    return {
      status: 'offline',
      url,
      error: isTimeout ? `Quá ${TIMEOUT_MS / 1000}s không phản hồi` : 'Không kết nối được (backend chưa chạy?)',
    };
  }
}
