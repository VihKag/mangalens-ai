/**
 * Test TÍCH HỢP: chạy ocrImage() thật tới backend Python thật (Phase 4.4).
 *
 * Mặc định BỎ QUA. Để chạy:
 *   1. Bật backend:  cd backend → .venv\Scripts\python -m app --port 8010
 *   2. PowerShell:   $env:MANGALENS_BACKEND_URL = "http://127.0.0.1:8010"; npm run test
 *
 * Node không có CORS (chỉ trình duyệt mới có) nên test gọi backend trực tiếp được,
 * giống background của extension (nhờ host_permissions).
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { describe, expect, it } from 'vitest';

import { backendUrlItem } from '@/storage/settings';

import { ocrImage } from './ocr';

const BACKEND_URL = process.env.MANGALENS_BACKEND_URL;
const SAMPLES = resolve(__dirname, '../../../test-pages/ocr-samples');

function sampleDataUrl(file: string): string {
  return `data:image/png;base64,${readFileSync(resolve(SAMPLES, file)).toString('base64')}`;
}

describe.skipIf(BACKEND_URL === undefined)('ocrImage ↔ backend thật', () => {
  it('đọc đúng ảnh mẫu tiếng Nhật chữ dọc và tiếng Hàn', async () => {
    await backendUrlItem.setValue(BACKEND_URL ?? '');

    const ja = await ocrImage({ dataUrl: sampleDataUrl('ja_vertical.png'), lang: 'ja' });
    expect(ja.engine).toBe('paddleocr');
    expect(ja.lines.map((line) => line.text)).toEqual(['おはよう！', '元気？']);

    const ko = await ocrImage({ dataUrl: sampleDataUrl('ko_bubble.png'), lang: 'ko' });
    expect(ko.text).toBe('안녕하세요!\n오랜만이에요.');
  }, 60_000);
});
