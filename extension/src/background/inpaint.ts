/**
 * bg:inpaint — gửi ảnh vùng + khung các dòng OCR lên backend POST /inpaint (Phase 8.2),
 * nhận lại ảnh đã xoá chữ gốc. Cùng cách gọi như bg:ocrImage (D5, D26).
 */
import type { InpaintRequest, InpaintResult, PixelBox } from '@/messaging/protocol';

import { backendFetch, readDetail } from './backendClient';

/** OpenCV xoá chữ một vùng chỉ vài ms; 15 s là dư cho ảnh lớn / máy bận OCR. */
export const INPAINT_TIMEOUT_MS = 15_000;

interface BackendInpaintResponse {
  engine: string;
  image: string;
  width: number;
  height: number;
  background: [number, number, number];
  maskRatio: number;
  elapsedMs: number;
  bubbles?: unknown;
}

const isPixelBox = (value: unknown): value is PixelBox =>
  Array.isArray(value) && value.length === 4 && value.every((n) => typeof n === 'number' && Number.isFinite(n));

/** `bubbles` từ backend → mảng khung hợp lệ (phần tử sai → null); thiếu / sai độ dài → []. */
export function readBubbles(raw: unknown, boxCount: number): (PixelBox | null)[] {
  if (!Array.isArray(raw) || raw.length !== boxCount) return [];
  return raw.map((item) => (isPixelBox(item) ? item : null));
}

export function isInpaintResponse(value: unknown): value is BackendInpaintResponse {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Partial<BackendInpaintResponse>;
  return (
    typeof v.engine === 'string' &&
    typeof v.image === 'string' &&
    v.image.startsWith('data:image/') &&
    typeof v.width === 'number' &&
    typeof v.height === 'number' &&
    Array.isArray(v.background) &&
    v.background.length === 3 &&
    v.background.every((channel) => typeof channel === 'number') &&
    typeof v.maskRatio === 'number' &&
    typeof v.elapsedMs === 'number'
  );
}

/** [[1,2,3,4],[5,6,7,8]] → "1,2,3,4;5,6,7,8" (tham số `boxes` của POST /inpaint). */
export function encodeBoxes(boxes: InpaintRequest['boxes']): string {
  return boxes.map((box) => box.map((n) => Math.max(0, Math.round(n))).join(',')).join(';');
}

export async function inpaintImage(request: InpaintRequest): Promise<InpaintResult> {
  const image = await (await fetch(request.dataUrl)).blob();

  let response: Response;
  try {
    ({ response } = await backendFetch(`/inpaint?boxes=${encodeURIComponent(encodeBoxes(request.boxes))}`, {
      method: 'POST',
      headers: { 'Content-Type': image.type || 'image/png' },
      body: image,
      signal: AbortSignal.timeout(INPAINT_TIMEOUT_MS),
    }));
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      throw new Error(`Xoá chữ quá ${INPAINT_TIMEOUT_MS / 1000} giây — backend có thể đang bận.`);
    }
    throw new Error('Không kết nối được backend (chưa chạy?) nên chưa xoá được chữ gốc.');
  }

  if (!response.ok) {
    const detail = await readDetail(response);
    if (response.status === 404 || response.status === 405) {
      throw new Error('Backend chưa có API xoá chữ (Phase 8) — cập nhật và chạy lại backend.');
    }
    throw new Error(`Xoá chữ lỗi ${response.status}${detail ? `: ${detail}` : ''}`);
  }

  const body: unknown = await response.json().catch(() => null);
  if (!isInpaintResponse(body)) throw new Error('Phản hồi xoá chữ không đúng định dạng.');
  return {
    engine: body.engine,
    dataUrl: body.image,
    width: body.width,
    height: body.height,
    background: body.background,
    maskRatio: body.maskRatio,
    elapsedMs: body.elapsedMs,
    bubbles: readBubbles(body.bubbles, request.boxes.length),
  };
}
