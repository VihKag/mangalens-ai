import { describe, expect, it } from 'vitest';

import type { RegionCapture } from './regions';
import { freshOcr, type RegionOcr } from './ocr';

const capture = (capturedAt: number): RegionCapture => ({
  dataUrl: 'data:,',
  width: 1,
  height: 1,
  scale: 1,
  partial: false,
  capturedAt,
});

const ocr = (capturedAt: number): RegionOcr => ({
  lang: 'ja',
  capturedAt,
  result: { lang: 'ja', engine: 'fake', text: 'x', elapsedMs: 1, image: { width: 1, height: 1 }, lines: [] },
});

describe('freshOcr', () => {
  it('cùng ảnh chụp → kết quả còn dùng được', () => {
    expect(freshOcr(ocr(100), capture(100))).toBeDefined();
  });

  it('vùng đã chụp lại (capturedAt khác) → kết quả cũ bị bỏ', () => {
    expect(freshOcr(ocr(100), capture(200))).toBeUndefined();
  });

  it('vùng bị di chuyển nên ảnh chụp đã bị xoá → không có kết quả', () => {
    expect(freshOcr(ocr(100), undefined)).toBeUndefined();
    expect(freshOcr(undefined, capture(100))).toBeUndefined();
  });
});
