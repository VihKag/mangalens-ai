import { describe, expect, it } from 'vitest';

import { blobToDataUrl } from './dataUrl';

describe('blobToDataUrl', () => {
  it('mã hoá base64 kèm MIME type', async () => {
    const blob = new Blob(['Xin chào'], { type: 'text/plain' });
    const url = await blobToDataUrl(blob);
    expect(url.startsWith('data:text/plain;base64,')).toBe(true);
    const decoded = new TextDecoder().decode(Uint8Array.from(atob(url.split(',')[1] ?? ''), (c) => c.charCodeAt(0)));
    expect(decoded).toBe('Xin chào');
  });

  it('xử lý được blob lớn (> 32 KB, nhiều khúc) mà không tràn stack', async () => {
    const bytes = new Uint8Array(200_000).map((_, i) => i % 256);
    const url = await blobToDataUrl(new Blob([bytes], { type: 'image/png' }));
    const back = Uint8Array.from(atob(url.split(',')[1] ?? ''), (c) => c.charCodeAt(0));
    expect(back.length).toBe(200_000);
    expect(back[123_456]).toBe(123_456 % 256);
  });
});
