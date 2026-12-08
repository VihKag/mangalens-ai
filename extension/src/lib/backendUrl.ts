/**
 * Kiểm tra + chuẩn hoá URL của backend Python.
 *
 * Vì sao chặt như vậy? manifest chỉ có host_permissions `http://127.0.0.1/*` (backend trên máy)
 * và `https://*.hf.space/*` (backend trên Hugging Face Space, D49). Nếu user nhập `localhost`
 * hoặc một domain khác, background sẽ bị Chrome chặn khi gọi API → báo lỗi ngay lúc nhập dễ hiểu
 * hơn nhiều so với lỗi CORS lúc dịch.
 */

export const DEFAULT_BACKEND_URL = 'http://127.0.0.1:8000';

/** Tên miền của một Hugging Face Space: `<tài-khoản>-<tên-space>.hf.space`. */
const HF_SPACE_HOST = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?\.hf\.space$/;

/** Backend trên cloud (cần token) — ngược với backend chạy trên máy này. */
export function isCloudBackendUrl(url: string): boolean {
  try {
    return HF_SPACE_HOST.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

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

  if (url.hostname.endsWith('.hf.space')) {
    if (url.protocol !== 'https:' || !HF_SPACE_HOST.test(url.hostname) || url.port !== '') {
      return { ok: false, error: 'Backend trên Hugging Face dùng dạng https://<tài-khoản>-<tên-space>.hf.space' };
    }
  } else {
    if (url.protocol !== 'http:') {
      return { ok: false, error: 'Backend trên máy dùng http:// (không phải https://).' };
    }
    if (url.hostname === 'localhost') {
      return { ok: false, error: 'Hãy dùng 127.0.0.1 thay cho localhost (extension chỉ có quyền với 127.0.0.1).' };
    }
    if (url.hostname !== '127.0.0.1') {
      return {
        ok: false,
        error: 'Chỉ hỗ trợ backend trên máy này (http://127.0.0.1:…) hoặc Hugging Face Space (https://….hf.space).',
      };
    }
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
