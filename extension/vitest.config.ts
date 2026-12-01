import { defineConfig } from 'vitest/config';
import { WxtVitest } from 'wxt/testing/vitest-plugin';

// Unit test chạy bằng Node (không cần Chrome).
// WxtVitest: dùng chung alias "@/…", auto-import và một `browser` giả của WXT.
export default defineConfig({
  plugins: [WxtVitest()],
  test: {
    include: ['src/**/*.test.ts'],
  },
});
