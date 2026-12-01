/**
 * Blob → data URL ("data:image/png;base64,…").
 *
 * Vì sao cần? chrome.runtime messaging chỉ gửi được dữ liệu dạng JSON
 * (chuỗi, số, object…) — không gửi được Blob. Ảnh vùng cắt ở background
 * phải đổi thành chuỗi base64 mới chuyển về content script được.
 *
 * Không dùng FileReader để chạy được cả trong service worker lẫn Node (unit test).
 */
export async function blobToDataUrl(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  // String.fromCharCode(...mảng lớn) sẽ tràn stack → xử lý từng khúc 32 KB.
  let binary = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return `data:${blob.type || 'application/octet-stream'};base64,${btoa(binary)}`;
}
