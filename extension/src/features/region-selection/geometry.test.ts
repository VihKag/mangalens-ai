import { describe, expect, it } from 'vitest';

import { moveRegion, resizeRegion } from './geometry';

const start = { x: 0.2, y: 0.3, width: 0.4, height: 0.2 };
const MIN = 0.05;

describe('moveRegion', () => {
  it('di chuyển giữ nguyên kích thước', () => {
    const next = moveRegion(start, 0.1, -0.1);
    expect(next.x).toBeCloseTo(0.3);
    expect(next.y).toBeCloseTo(0.2);
    expect(next.width).toBe(0.4);
    expect(next.height).toBe(0.2);
  });

  it('không cho ra khỏi mép ảnh', () => {
    expect(moveRegion(start, 5, 5)).toEqual({ x: 0.6, y: 0.8, width: 0.4, height: 0.2 });
    expect(moveRegion(start, -5, -5)).toEqual({ x: 0, y: 0, width: 0.4, height: 0.2 });
  });
});

describe('resizeRegion', () => {
  it("'se' chỉ di chuyển cạnh phải và cạnh dưới", () => {
    const next = resizeRegion(start, 'se', 0.1, 0.1, MIN, MIN);
    expect(next.x).toBe(0.2);
    expect(next.y).toBe(0.3);
    expect(next.width).toBeCloseTo(0.5);
    expect(next.height).toBeCloseTo(0.3);
  });

  it("'n' chỉ di chuyển cạnh trên", () => {
    const next = resizeRegion(start, 'n', 0.5, -0.1, MIN, MIN);
    expect(next.x).toBe(0.2);
    // width = right − left = 0.6 − 0.2 = 0.4000000000000001 (sai số số thực) → so gần đúng
    expect(next.width).toBeCloseTo(0.4);
    expect(next.y).toBeCloseTo(0.2);
    expect(next.height).toBeCloseTo(0.3);
  });

  it('cạnh bị kẹp trong ảnh (0–1)', () => {
    const next = resizeRegion(start, 'nw', -5, -5, MIN, MIN);
    expect(next.x).toBe(0);
    expect(next.y).toBe(0);
    expect(next.x + next.width).toBeCloseTo(0.6);
    expect(next.y + next.height).toBeCloseTo(0.5);
  });

  it('không lộn ngược: luôn chừa kích thước tối thiểu', () => {
    const next = resizeRegion(start, 'n', 0, 5, MIN, MIN);
    expect(next.height).toBeCloseTo(MIN);
    expect(next.y + next.height).toBeCloseTo(0.5); // cạnh dưới đứng yên
  });
});
