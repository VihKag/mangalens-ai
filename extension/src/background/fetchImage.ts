/**
 * bg:fetchImage (2026-12-08) — đọc file ảnh truyện thay cho content script khi bị CORS chặn.
 *
 * Service worker của extension fetch được ảnh khác origin NẾU có quyền host cho origin đó
 * (activeTab = origin của tab, hoặc quyền tuỳ chọn "<all_urls>" user tự bật). Không có quyền
 * → fetch lỗi → content script quay về chụp màn hình như cũ.
 */
import { blobToDataUrl } from '@/lib/dataUrl';

const FETCH_TIMEOUT_MS = 20_000;
/** Ảnh truyện thật hiếm khi quá vài MB; chặn file khổng lồ để không treo messaging. */
export const MAX_IMAGE_BYTES = 15 * 1024 * 1024;

export async function fetchImage({ url }: { url: string }): Promise<{ dataUrl: string }> {
  if (!/^https?:\/\//i.test(url)) throw new Error('Chỉ đọc được ảnh http(s).');
  const response = await fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
  if (!response.ok) throw new Error(`Không tải được ảnh (${response.status}).`);
  const blob = await response.blob();
  if (!blob.type.startsWith('image/')) throw new Error('File không phải ảnh.');
  if (blob.size > MAX_IMAGE_BYTES) throw new Error('Ảnh quá lớn.');
  return { dataUrl: await blobToDataUrl(blob) };
}
