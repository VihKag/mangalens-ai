import { describe, expect, it } from 'vitest';

import { isSameRect, visiblePartAsRegion } from './wholeImage';

describe('visiblePartAsRegion', () => {
  it('ảnh thấy trọn → cả ảnh', () => {
    expect(
      visiblePartAsRegion({ left: 100, top: 50, width: 400, height: 600 }, { left: 100, top: 50, right: 500, bottom: 650 }),
    ).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });

  it('ảnh webtoon cao hơn màn hình, đã cuộn → đúng đoạn đang thấy', () => {
    // Ảnh cao 3000 px, đỉnh ảnh ở -1000 → màn hình (cao 800) thấy y 1000–1800 của ảnh.
    const region = visiblePartAsRegion(
      { left: 0, top: -1000, width: 800, height: 3000 },
      { left: 0, top: 0, right: 800, bottom: 800 },
    );
    expect(region?.x).toBe(0);
    expect(region?.width).toBe(1);
    expect(region?.y).toBeCloseTo(1000 / 3000);
    expect(region?.height).toBeCloseTo(800 / 3000);
  });

  it('chỉ ló một mép nhỏ / ảnh rỗng → null', () => {
    expect(
      visiblePartAsRegion({ left: 0, top: 750, width: 800, height: 1000 }, { left: 0, top: 750, right: 800, bottom: 800 }),
    ).toBeNull();
    expect(visiblePartAsRegion({ left: 0, top: 0, width: 0, height: 0 }, { left: 0, top: 0, right: 200, bottom: 200 })).toBeNull();
  });
});

describe('isSameRect', () => {
  it('lệch ≤ 1 % → trùng; lệch hơn → khác', () => {
    const a = { x: 0, y: 0.3, width: 1, height: 0.25 };
    expect(isSameRect(a, { x: 0.005, y: 0.305, width: 0.995, height: 0.25 })).toBe(true);
    expect(isSameRect(a, { x: 0, y: 0.35, width: 1, height: 0.25 })).toBe(false);
  });
});
