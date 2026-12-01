import { describe, expect, it } from 'vitest';

import { intersectRects, planCrop } from './crop';

describe('planCrop', () => {
  it('đo tỉ lệ từ ảnh chụp: viewport 1000 CSS px, ảnh chụp 1250 px → ×1.25', () => {
    const plan = planCrop({ x: 100, y: 40, width: 200, height: 80 }, 1000, { width: 1250, height: 1000 });
    expect(plan.scale).toBe(1.25);
    expect(plan.device).toEqual({ x: 125, y: 50, width: 250, height: 100 });
  });

  it('ảnh chụp bị Chrome làm tròn (dpr 1.1, viewport 1001) → vẫn khớp pixel thật', () => {
    const plan = planCrop({ x: 0, y: 0, width: 1001, height: 10 }, 1001, { width: 1101, height: 800 });
    expect(plan.device.width).toBe(1101); // phủ đúng hết bề ngang ảnh chụp
  });

  it('vùng lòi ra ngoài ảnh chụp → bị kẹp', () => {
    const plan = planCrop({ x: 950, y: -20, width: 100, height: 60 }, 1000, { width: 1000, height: 700 });
    expect(plan.device).toEqual({ x: 950, y: 0, width: 50, height: 40 });
  });
});

describe('intersectRects', () => {
  it('trả về phần chồng nhau', () => {
    expect(intersectRects({ x: 0, y: 0, width: 100, height: 100 }, { x: 50, y: 60, width: 100, height: 100 })).toEqual({
      x: 50,
      y: 60,
      width: 50,
      height: 40,
    });
  });

  it('không chồng nhau → null', () => {
    expect(intersectRects({ x: 0, y: 0, width: 10, height: 10 }, { x: 20, y: 0, width: 10, height: 10 })).toBeNull();
  });
});
