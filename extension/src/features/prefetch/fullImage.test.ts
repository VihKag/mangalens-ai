import { describe, expect, it } from 'vitest';

import { isBackendImageType, pickPrefetchTargets, planFullImage, type ImageBox } from './fullImage';

describe('planFullImage', () => {
  it('trang manga vừa cỡ → gửi nguyên file', () => {
    expect(planFullImage(1200, 1800)).toEqual({ width: 1200, height: 1800, resize: false });
  });

  it('ảnh quá to → thu nhỏ cạnh dài về 2400 px, giữ tỉ lệ', () => {
    expect(planFullImage(3000, 4000)).toEqual({ width: 1800, height: 2400, resize: true });
  });

  it('dải webtoon dài, ảnh nhỏ, kích thước hỏng → null (dịch từng đoạn như cũ)', () => {
    expect(planFullImage(800, 12000)).toBeNull();
    expect(planFullImage(120, 160)).toBeNull();
    expect(planFullImage(0, 0)).toBeNull();
    expect(planFullImage(Number.NaN, 100)).toBeNull();
  });
});

describe('isBackendImageType', () => {
  it('png/jpeg/webp gửi thẳng; gif/avif phải vẽ lại', () => {
    expect(isBackendImageType('image/jpeg')).toBe(true);
    expect(isBackendImageType('image/webp')).toBe(true);
    expect(isBackendImageType('image/gif')).toBe(false);
    expect(isBackendImageType('image/avif')).toBe(false);
  });
});

describe('pickPrefetchTargets', () => {
  const page = (id: string, top: number, left = 0): ImageBox => ({ id, top, bottom: top + 900, left });
  // Màn hình cao 800: p1 đã cuộn qua, p2 đang hiện, p3–p5 ở dưới.
  const images = [page('p4', 2000), page('p2', -200), page('p1', -1200), page('p3', 800), page('p5', 3000)];

  it('ảnh đang hiện + `ahead` ảnh kế tiếp theo thứ tự đọc, bỏ ảnh đã cuộn qua', () => {
    expect(pickPrefetchTargets(images, 800, new Set(), 2)).toEqual(['p2', 'p3', 'p4']);
  });

  it('bỏ ảnh đã xử lý nhưng không lấy thêm ảnh xa hơn', () => {
    expect(pickPrefetchTargets(images, 800, new Set(['p2', 'p3']), 2)).toEqual(['p4']);
  });

  it('hai ảnh cùng hàng → trái trước phải; ahead = 0 → tắt', () => {
    const spread = [page('right', 100, 600), page('left', 100, 0)];
    expect(pickPrefetchTargets(spread, 800, new Set(), 1)).toEqual(['left', 'right']);
    expect(pickPrefetchTargets(images, 800, new Set(), 0)).toEqual([]);
  });
});
