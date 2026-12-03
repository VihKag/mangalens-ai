/**
 * Chuyển file PDF từ background sang trang xem PDF (2026-12-03) qua Cache Storage của extension
 * (cùng origin chrome-extension:// nên cả service worker lẫn trang đều đọc được; file vài chục MB
 * không nhét vừa message). Chỉ giữ MAX_FILES file gần nhất.
 */
const CACHE_NAME = 'mangalens-pdf';
/** Cache Storage chỉ nhận khoá http(s) → dùng tên miền .invalid (không bao giờ có thật). */
const KEY_PREFIX = 'https://mangalens.invalid/pdf/';
const MAX_FILES = 3;

export async function savePdf(blob: Blob, name: string): Promise<string> {
  const id = crypto.randomUUID();
  const cache = await caches.open(CACHE_NAME);
  await cache.put(
    KEY_PREFIX + id,
    new Response(blob, { headers: { 'Content-Type': 'application/pdf', 'X-File-Name': encodeURIComponent(name) } }),
  );
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_FILES)).map((key) => cache.delete(key)));
  return id;
}

export async function loadPdf(id: string): Promise<{ data: ArrayBuffer; name: string } | null> {
  const cache = await caches.open(CACHE_NAME);
  const response = await cache.match(KEY_PREFIX + id);
  if (response === undefined) return null;
  const name = decodeURIComponent(response.headers.get('X-File-Name') ?? '') || 'document.pdf';
  return { data: await response.arrayBuffer(), name };
}
