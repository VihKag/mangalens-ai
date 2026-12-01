import { describe, expect, it } from 'vitest';

import { cssToDevice, cssToNatural, getRenderedImageBox, relativeToCss, type ImageLayout } from './coordinates';

const noEdges = { top: 0, right: 0, bottom: 0, left: 0 };

/** Ảnh gốc 800×1200 (giống assets/page-ja.svg). */
function layout(overrides: Partial<ImageLayout>): ImageLayout {
  return {
    element: { x: 100, y: 50, width: 400, height: 600 },
    border: noEdges,
    padding: noEdges,
    natural: { width: 800, height: 1200 },
    objectFit: 'fill',
    objectPosition: '50% 50%',
    ...overrides,
  };
}

describe('relativeToCss', () => {
  it('nhân tỉ lệ với khung ảnh hiện tại', () => {
    expect(relativeToCss({ x: 0.25, y: 0.5, width: 0.5, height: 0.1 }, { x: 100, y: 50, width: 400, height: 600 })).toEqual(
      { x: 200, y: 350, width: 200, height: 60 },
    );
  });
});

describe('cssToDevice', () => {
  it('dpr 1 → giữ nguyên', () => {
    expect(cssToDevice({ x: 10, y: 20, width: 30, height: 40 }, 1)).toEqual({ x: 10, y: 20, width: 30, height: 40 });
  });

  it('dpr 1.25 (zoom 125%) → nhân 1.25 và làm tròn RA NGOÀI', () => {
    // 10.4 * 1.25 = 13 ; (10.4 + 20.3) * 1.25 = 38.375 → ceil 39
    expect(cssToDevice({ x: 10.4, y: 0, width: 20.3, height: 8 }, 1.25)).toEqual({ x: 13, y: 0, width: 26, height: 10 });
  });

  it('dpr 2 (màn hình Retina / 200%)', () => {
    expect(cssToDevice({ x: 100, y: 50, width: 200, height: 60 }, 2)).toEqual({ x: 200, y: 100, width: 400, height: 120 });
  });

  it('kẹp trong kích thước ảnh chụp', () => {
    expect(cssToDevice({ x: -10, y: 590, width: 50, height: 50 }, 1, { width: 1000, height: 600 })).toEqual({
      x: 0,
      y: 590,
      width: 40,
      height: 10,
    });
  });
});

describe('getRenderedImageBox (object-fit)', () => {
  it('fill: ảnh phủ đúng content box', () => {
    expect(getRenderedImageBox(layout({}))).toEqual({ x: 100, y: 50, width: 400, height: 600 });
  });

  it('padding + border bị trừ ra khỏi khung', () => {
    const box = getRenderedImageBox(
      layout({
        element: { x: 0, y: 0, width: 460, height: 660 },
        border: { top: 10, right: 10, bottom: 10, left: 10 },
        padding: { top: 20, right: 20, bottom: 20, left: 20 },
      }),
    );
    expect(box).toEqual({ x: 30, y: 30, width: 400, height: 600 });
  });

  it('contain trong khung vuông 400×400: ảnh 266.7×400, căn giữa ngang', () => {
    const box = getRenderedImageBox(layout({ element: { x: 0, y: 0, width: 400, height: 400 }, objectFit: 'contain' }));
    expect(box.width).toBeCloseTo(266.667, 2);
    expect(box.height).toBeCloseTo(400);
    expect(box.x).toBeCloseTo(66.667, 2);
    expect(box.y).toBeCloseTo(0);
  });

  it('cover trong khung 400×300: ảnh 400×600, lòi ra trên/dưới 150px', () => {
    const box = getRenderedImageBox(layout({ element: { x: 0, y: 0, width: 400, height: 300 }, objectFit: 'cover' }));
    expect(box).toEqual({ x: 0, y: -150, width: 400, height: 600 });
  });

  it('none + object-position 0 0: kích thước gốc, dính góc trên trái', () => {
    const box = getRenderedImageBox(
      layout({ element: { x: 0, y: 0, width: 300, height: 300 }, objectFit: 'none', objectPosition: '0% 0%' }),
    );
    expect(box).toEqual({ x: 0, y: 0, width: 800, height: 1200 });
  });

  it('object-position bằng px', () => {
    const box = getRenderedImageBox(
      layout({ element: { x: 0, y: 0, width: 300, height: 300 }, objectFit: 'none', objectPosition: '-100px 20px' }),
    );
    expect(box.x).toBe(-100);
    expect(box.y).toBe(20);
  });
});

describe('cssToNatural', () => {
  it('ảnh thu nhỏ 50% (scale 2): vùng CSS × 2', () => {
    const imageBox = { x: 100, y: 50, width: 400, height: 600 };
    expect(cssToNatural({ x: 200, y: 350, width: 200, height: 60 }, imageBox, { width: 800, height: 1200 })).toEqual({
      x: 200,
      y: 600,
      width: 400,
      height: 120,
    });
  });

  it('contain: phần vùng rơi vào viền trống bị cắt bỏ', () => {
    // Cả khung 400×400, ảnh thật nằm từ x≈66.7 → 333.3
    const imageBox = getRenderedImageBox(layout({ element: { x: 0, y: 0, width: 400, height: 400 }, objectFit: 'contain' }));
    expect(cssToNatural({ x: 0, y: 0, width: 400, height: 400 }, imageBox, { width: 800, height: 1200 })).toEqual({
      x: 0,
      y: 0,
      width: 800,
      height: 1200,
    });
  });

  it('cover: vùng phủ cả khung chỉ ứng với phần giữa của ảnh', () => {
    const imageBox = getRenderedImageBox(layout({ element: { x: 0, y: 0, width: 400, height: 300 }, objectFit: 'cover' }));
    // Ảnh hiển thị 400×600 (scale 0.5), phần thấy được là y 150 → 450 (CSS) → 300 → 900 (natural)
    expect(cssToNatural({ x: 0, y: 0, width: 400, height: 300 }, imageBox, { width: 800, height: 1200 })).toEqual({
      x: 0,
      y: 300,
      width: 800,
      height: 600,
    });
  });
});
