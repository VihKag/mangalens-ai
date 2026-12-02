/**
 * Copy chữ vào clipboard từ content script.
 * `navigator.clipboard` chỉ chạy trên trang HTTPS (secure context) và khi trang đang focus;
 * trang truyện HTTP hoặc bị chặn quyền → dùng cách cũ: textarea ẩn + execCommand('copy').
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.style.cssText = 'position:fixed;top:-1000px;opacity:0';
    document.body.append(area);
    area.select();
    const ok = document.execCommand('copy');
    area.remove();
    return ok;
  }
}
