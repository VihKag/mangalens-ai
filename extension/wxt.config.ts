import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

// Tài liệu: https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
// WXT tự sinh manifest.json từ file này + các file trong entrypoints/.
// `version` lấy từ package.json, `background` / `action` / `content_scripts`
// lấy từ thư mục entrypoints/ — KHÔNG khai báo lại ở đây.
export default defineConfig({
  // Toàn bộ source nằm trong src/ (entrypoints, components, storage...).
  // Alias: "@/..." → src/, "@@/..." → thư mục extension/. public/ vẫn ở extension/public.
  srcDir: 'src',

  modules: ['@wxt-dev/module-react'],

  // Plugin Vite dùng chung cho MỌI entrypoint (popup, options, content).
  // Tailwind v4 quét source để chỉ sinh ra class thực sự được dùng.
  vite: () => ({
    plugins: [tailwindcss()],
  }),

  manifest: {
    name: 'MangaLens AI',
    description: 'Dịch manga, manhwa, manhua sang tiếng Việt ngay trên trang web.',

    // Chrome 116+: service worker MV3 sống ổn định hơn khi đang có request mạng.
    minimum_chrome_version: '116',

    // Nguyên tắc least privilege — cả 3 quyền này KHÔNG gây cảnh báo khi cài:
    //  - activeTab : quyền tạm thời trên tab hiện tại, chỉ cấp khi user bấm icon
    //                hoặc phím tắt. Cần cho captureVisibleTab + inject script.
    //  - scripting : chrome.scripting.executeScript để inject content script khi cần.
    //  - storage   : chrome.storage cho settings.
    permissions: ['activeTab', 'scripting', 'storage'],

    // Backend Python chạy local (Phase 4). Không ghi port → khớp mọi port.
    // Dùng 127.0.0.1 thay vì localhost để tránh Windows phân giải sang IPv6 (::1).
    host_permissions: ['http://127.0.0.1/*'],

    // Phím tắt. Nhấn phím tắt cũng cấp activeTab giống như bấm icon.
    // Lưu ý: Chrome chỉ đọc suggested_key lúc CÀI LẦN ĐẦU → thêm phím mới phải
    // gỡ + load lại extension, hoặc tự gán ở chrome://extensions/shortcuts.
    commands: {
      _execute_action: {
        suggested_key: { default: 'Alt+Shift+M' },
        description: 'Mở MangaLens AI',
      },
      'activate-page': {
        suggested_key: { default: 'Alt+Shift+L' },
        description: 'Kích hoạt MangaLens trên trang hiện tại',
      },
    },
  },
});
