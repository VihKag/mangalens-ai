/**
 * bg:ocrImage — gửi ảnh vùng lên backend POST /ocr (Phase 4.4).
 *
 * Chạy trong background vì: (1) quyết định D5 — mọi network call đi qua background;
 * (2) background có host_permissions 127.0.0.1 nên không bị CORS (content script
 * chạy dưới origin của TRANG truyện thì bị backend/trình duyệt chặn — xem backend/app/security.py).
 *
 * Mọi lỗi đều đổi thành câu tiếng Việt dễ hiểu để hiện thẳng lên panel.
 */
import type { OcrImageRequest, OcrResult } from '@/messaging/protocol';

import { backendFetch } from './backendClient';

/**
 * Request đầu tiên sau khi bật backend mất ~3 s (nạp model, đo ở 4.3); đọc ảnh ~1 s.
 * 20 s để dư cho máy chậm / ảnh lớn mà vẫn không treo mãi khi backend bị kẹt.
 */
export const OCR_TIMEOUT_MS = 20_000;

/** Kiểm tra phản hồi đúng định dạng backend MangaLens (không tin mù quáng dữ liệu từ mạng). */
export function isOcrResult(value: unknown): value is OcrResult {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Partial<OcrResult>;
  return (
    typeof v.text === 'string' &&
    typeof v.engine === 'string' &&
    typeof v.elapsedMs === 'number' &&
    Array.isArray(v.lines) &&
    v.lines.every(
      (line) =>
        typeof line?.text === 'string' &&
        typeof line.score === 'number' &&
        Array.isArray(line.box) &&
        line.box.length === 4,
    )
  );
}

/** Lấy câu lỗi `detail` mà FastAPI trả về (nếu có). */
async function readDetail(response: Response): Promise<string | null> {
  const body: unknown = await response.json().catch(() => null);
  if (typeof body === 'object' && body !== null && typeof (body as { detail?: unknown }).detail === 'string') {
    return (body as { detail: string }).detail;
  }
  return null;
}

export async function ocrImage(request: OcrImageRequest): Promise<OcrResult> {
  // data URL → Blob: fetch() đọc được cả "data:image/png;base64,…" (không ra mạng).
  const image = await (await fetch(request.dataUrl)).blob();

  let url = '';
  let response: Response;
  try {
    const result = await backendFetch(`/ocr?lang=${encodeURIComponent(request.lang)}`, {
      method: 'POST',
      headers: { 'Content-Type': image.type || 'image/png' },
      body: image,
      signal: AbortSignal.timeout(OCR_TIMEOUT_MS),
    });
    url = result.url;
    response = result.response;
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      throw new Error(`Backend quá ${OCR_TIMEOUT_MS / 1000} giây không trả lời. Thử lại, hoặc xem cửa sổ backend có báo lỗi không.`);
    }
    throw new Error(
      'Không kết nối được backend (chưa chạy?). Mở PowerShell: cd backend → .venv\\Scripts\\python -m app — và kiểm tra URL backend trong ⚙ Cài đặt.',
    );
  }

  if (!response.ok) {
    const detail = await readDetail(response);
    if (response.status === 404 || response.status === 405) {
      throw new Error(`Địa chỉ ${url} không có API OCR — cổng này có thể đang chạy chương trình khác.`);
    }
    if (response.status === 403) {
      throw new Error('Backend từ chối (403): bản extension và backend không khớp nhau. Cập nhật cả hai lên bản mới nhất.');
    }
    throw new Error(`Backend báo lỗi ${response.status}${detail ? `: ${detail}` : ''}`);
  }

  const body: unknown = await response.json().catch(() => null);
  if (!isOcrResult(body)) {
    throw new Error('Phản hồi không đúng định dạng của backend MangaLens.');
  }
  return body;
}
