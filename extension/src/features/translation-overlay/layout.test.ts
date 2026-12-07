import { describe, expect, it } from 'vitest';

import { bubbleArea, fitText, textAreaInRegion, textColorsFor, widenBox, wrapText, type MeasureText } from './layout';

/** Đo giả: mỗi ký tự rộng 0.5 × cỡ chữ. */
const measure: MeasureText = (text, fontSize) => text.length * fontSize * 0.5;

describe('textAreaInRegion', () => {
  it('hộp bao các dòng → tỉ lệ trong vùng, có nới lề, kẹp 0–1', () => {
    const box = textAreaInRegion(
      [
        [20, 10, 60, 30],
        [30, 40, 80, 60],
      ],
      { width: 100, height: 100 },
      0,
    );
    expect(box?.x).toBeCloseTo(0.2);
    expect(box?.y).toBeCloseTo(0.1);
    expect(box?.width).toBeCloseTo(0.6);
    expect(box?.height).toBeCloseTo(0.5);

    const padded = textAreaInRegion([[0, 0, 100, 100]], { width: 100, height: 100 });
    expect(padded).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });

  it('không có dòng → null', () => {
    expect(textAreaInRegion([], { width: 100, height: 100 })).toBeNull();
  });
});

describe('widenBox', () => {
  it('khung chữ dọc hẹp được nới ngang quanh tâm, kẹp trong vùng', () => {
    const box = widenBox({ x: 0.45, y: 0, width: 0.1, height: 1 }, 1, 0.8);
    expect(box.width).toBeCloseTo(0.8);
    expect(box.x).toBeCloseTo(0.1);
    const edge = widenBox({ x: 0.9, y: 0, width: 0.1, height: 1 }, 1, 0.8);
    expect(edge.x + edge.width).toBeCloseTo(1);
  });

  it('khung đủ rộng → giữ nguyên', () => {
    const box = { x: 0, y: 0, width: 1, height: 0.5 };
    expect(widenBox(box, 1)).toBe(box);
  });
});

describe('wrapText', () => {
  it('ngắt theo từ, giữ xuống dòng có sẵn, cắt từ quá dài', () => {
    expect(wrapText('xin chào bạn', 35, 10, measure)).toEqual(['xin', 'chào', 'bạn']);
    expect(wrapText('a b\nc', 100, 10, measure)).toEqual(['a b', 'c']);
    expect(wrapText('aaaaaaaaaa', 25, 10, measure)).toEqual(['aaaaa', 'aaaaa']);
  });
});

describe('fitText', () => {
  it('chọn cỡ lớn nhất vừa khung', () => {
    // 1 dòng "xin chào" (8 ký tự) vừa tới cỡ 25; 2 dòng "xin"/"chào" vừa tới cỡ 50 → bị chặn ở max 40.
    const result = fitText('xin chào', 100, 100, measure, { minFontSize: 8, maxFontSize: 40, lineHeight: 1 });
    expect(result).toEqual({ fontSize: 40, lines: ['xin', 'chào'], overflow: false });
  });

  it('bong bóng hẹp: chọn cỡ nhỏ hơn để không bẻ từ theo ký tự', () => {
    // Khung 40×200: "muộn" ở cỡ 20 rộng 40 — vừa; cỡ lớn hơn chỉ vừa cao khi bẻ thành ký tự.
    const result = fitText('muộn rồi đấy', 40, 200, measure, { minFontSize: 8, maxFontSize: 60, lineHeight: 1 });
    expect(result.lines).toEqual(['muộn', 'rồi', 'đấy']);
    expect(result.fontSize).toBe(20);
    expect(result.overflow).toBe(false);
  });

  it('từ quá dài cho mọi cỡ → vẫn cắt theo ký tự thay vì tràn', () => {
    const result = fitText('aaaaaaaaaaaaaaaaaaaa', 20, 200, measure, { minFontSize: 8, maxFontSize: 40, lineHeight: 1 });
    expect(result.overflow).toBe(false);
    expect(result.lines.length).toBeGreaterThan(1);
  });

  it('không vừa cả cỡ nhỏ nhất → overflow', () => {
    const result = fitText('một câu rất dài không thể vừa', 20, 10, measure, {
      minFontSize: 8,
      maxFontSize: 20,
      lineHeight: 1.2,
    });
    expect(result.overflow).toBe(true);
    expect(result.fontSize).toBe(8);
  });
});

describe('textColorsFor', () => {
  it('nền sáng → chữ đen viền trắng; nền tối → chữ trắng viền đen', () => {
    expect(textColorsFor([255, 255, 255])).toEqual({ color: '#000000', halo: '#ffffff' });
    expect(textColorsFor([230, 220, 200])).toEqual({ color: '#000000', halo: '#ffffff' });
    expect(textColorsFor([0, 0, 0])).toEqual({ color: '#ffffff', halo: '#000000' });
    expect(textColorsFor([40, 60, 120])).toEqual({ color: '#ffffff', halo: '#000000' });
  });
});

describe('bubbleArea', () => {
  const size = { width: 200, height: 100 };
  it('các dòng cùng một bong bóng → khung bong bóng theo tỉ lệ ảnh', () => {
    const bubble = [20, 10, 120, 90] as const;
    expect(bubbleArea([0, 1], [bubble, bubble, null], size)).toEqual({ x: 0.1, y: 0.1, width: 0.5, height: 0.8 });
    expect(bubbleArea([1, 2], [null, bubble, null], size)).toEqual({ x: 0.1, y: 0.1, width: 0.5, height: 0.8 });
  });

  it('không có bong bóng / hai bong bóng khác nhau / backend cũ ([]) → null', () => {
    expect(bubbleArea([0], [null], size)).toBeNull();
    expect(bubbleArea([0, 1], [[0, 0, 50, 50], [60, 0, 120, 50]], size)).toBeNull();
    expect(bubbleArea([0, 1], [], size)).toBeNull();
  });
});
