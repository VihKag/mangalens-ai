/**
 * Kiểm tra + chuẩn hoá URL của backend Python local.
 *
 * Vì sao chặt như vậy? manifest chỉ có host_permissions `http://127.0.0.1/*`.
 * Nếu user nhập `localhost` hoặc một domain khác, background sẽ bị Chrome chặn
 * khi gọi API → báo lỗi ngay lúc nhập dễ hiểu hơn nhiều so với lỗi CORS lúc dịch.
 */

export const DEFAULT_BACKEND_URL = 'http://127.0.0.1:8000';

export type BackendUrlResult = { ok: true; url: string } | { ok: false; error: string };

export function parseBackendUrl(input: string): BackendUrlResult {
  const trimmed = input.trim();
  if (trimmed === '') {
    return { ok: false, error: 'Vui lòng nhập URL backend.' };
  }

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return { ok: false, error: 'URL không hợp lệ. Ví dụ đúng: http://127.0.0.1:8000' };
  }

  if (url.protocol !== 'http:') {
    return { ok: false, error: 'Backend local dùng http:// (không phải https://).' };
  }
  if (url.hostname === 'localhost') {
    return { ok: false, error: 'Hãy dùng 127.0.0.1 thay cho localhost (extension chỉ có quyền với 127.0.0.1).' };
  }
  if (url.hostname !== '127.0.0.1') {
    return { ok: false, error: 'Chỉ hỗ trợ backend chạy trên máy này (127.0.0.1).' };
  }
  if (url.pathname !== '/' || url.search !== '' || url.hash !== '') {
    return { ok: false, error: 'Chỉ nhập địa chỉ gốc, không kèm đường dẫn. Ví dụ: http://127.0.0.1:8000' };
  }

  // url.origin bỏ dấu "/" ở cuối và bỏ port mặc định → luôn ra một dạng chuẩn.
  return { ok: true, url: url.origin };
}

/** Type guard dùng cho useStorageItem: chỉ chấp nhận URL đã ở dạng chuẩn. */
export function isValidBackendUrl(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const result = parseBackendUrl(value);
  return result.ok && result.url === value;
}
