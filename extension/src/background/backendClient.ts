/**
 * Mọi request từ extension tới backend Python đi qua đây (Phase 4.1).
 *
 * Gắn header `X-MangaLens-Client: extension` — backend từ chối (403) mọi request
 * thiếu header này, trừ /health. Trang web lạ không gửi được header tự đặt tới
 * 127.0.0.1 (trình duyệt chặn bằng CORS), còn background của extension thì được
 * nhờ host_permissions. Xem backend/app/security.py.
 */
import { backendUrlItem } from '@/storage/settings';

export const CLIENT_HEADER = 'X-MangaLens-Client';
export const CLIENT_HEADER_VALUE = 'extension';

/** fetch(`${backendUrl}${path}`) kèm header nhận diện extension. */
export async function backendFetch(path: string, init: RequestInit = {}): Promise<{ url: string; response: Response }> {
  const baseUrl = await backendUrlItem.getValue();
  const url = `${baseUrl}${path}`;
  const headers = new Headers(init.headers);
  headers.set(CLIENT_HEADER, CLIENT_HEADER_VALUE);
  const response = await fetch(url, { ...init, headers });
  return { url, response };
}

/** Lấy câu lỗi `detail` mà FastAPI trả về (nếu có). */
export async function readDetail(response: Response): Promise<string | null> {
  const body: unknown = await response.json().catch(() => null);
  if (typeof body === 'object' && body !== null && typeof (body as { detail?: unknown }).detail === 'string') {
    return (body as { detail: string }).detail;
  }
  return null;
}
