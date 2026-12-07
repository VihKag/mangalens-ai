import ReactDOM from 'react-dom/client';

import { createShadowRootUi, defineContentScript } from '#imports';

// `?inline` → Vite trả về NỘI DUNG CSS dạng string (đã qua Tailwind),
// không tạo file .css riêng → không cần web_accessible_resources.
import contentUiCss from '@/assets/styles/content-ui.css?inline';
import { registerHandlers, sendToBackground } from '@/messaging/core';
import { panelMinimizedItem } from '@/storage/settings';

import { ContentApp } from './ContentApp';
import { CONTENT_UI_TAG } from './constants';
import { getPageImageStats } from './pageImageStats';

declare global {
  interface Window {
    /** Cờ chống inject trùng khi 2 lần kích hoạt xảy ra gần như cùng lúc. */
    __MANGALENS_LOADED__?: boolean;
  }
}

export default defineContentScript({
  // KHÔNG đăng ký trong manifest. Background inject bằng
  // chrome.scripting.executeScript khi user kích hoạt — nhờ quyền activeTab.
  // Không khai báo `matches` → WXT không thêm host_permissions nào.
  registration: 'runtime',

  // Tự nạp CSS vào shadow root qua option `css` bên dưới.
  cssInjectionMode: 'manual',

  async main(ctx) {
    // Thông thường background đã hỏi "content:ping" trước khi inject,
    // nhưng vẫn giữ cờ này phòng trường hợp 2 lần inject chạy song song.
    if (window.__MANGALENS_LOADED__) return;

    // Trang là PDF (trình xem PDF của Chrome, URL không đuôi .pdf): không vẽ lên được →
    // mở lại file trong trình xem PDF của MangaLens.
    if (document.contentType === 'application/pdf') {
      await sendToBackground('bg:openPdf', { url: location.href });
      return;
    }
    window.__MANGALENS_LOADED__ = true;

    const ui = await createShadowRootUi<ReactDOM.Root>(ctx, {
      name: CONTENT_UI_TAG,
      position: 'inline',
      anchor: 'body',
      append: 'last',
      css: contentUiCss,
      // Chặn sự kiện bàn phím/chuột trong UI của mình lan ra trang web
      // (tránh kích hoạt phím tắt của trang khi gõ vào ô input của mình).
      isolateEvents: true,
      onMount(container) {
        const app = document.createElement('div');
        container.append(app);
        const root = ReactDOM.createRoot(app);
        root.render(<ContentApp onClose={() => ui.remove()} />);
        return root;
      },
      onRemove(root) {
        root?.unmount();
      },
    });

    ui.mount();

    // Nhận lệnh từ background (xem src/messaging/protocol.ts).
    const unregister = registerHandlers({
      'content:ping': () => ({ ready: true }) as const,
      'content:show': () => {
        if (!ui.mounted) ui.mount();
        void panelMinimizedItem.setValue(false); // bấm icon / Alt+Shift+L = muốn thấy panel đầy đủ
        return undefined;
      },
      // ui.mounted = React root khi panel đang mở, undefined khi đã đóng (✕).
      'content:getImageStats': () => getPageImageStats(ui.mounted !== undefined),
    });

    // Extension bị reload/gỡ → ctx bị huỷ → WXT tự gỡ UI; dọn listener + cờ.
    ctx.onInvalidated(() => {
      unregister();
      delete window.__MANGALENS_LOADED__;
    });
  },
});
