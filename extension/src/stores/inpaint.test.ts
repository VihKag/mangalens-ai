import { beforeEach, describe, expect, it } from 'vitest';

import type { InpaintResult } from '@/messaging/protocol';

import { freshInpaint, needsInpaint, useInpaint } from './inpaint';
import type { RegionCapture } from './regions';

const RESULT: InpaintResult = {
  engine: 'opencv-telea',
  dataUrl: 'data:image/png;base64,AA==',
  width: 10,
  height: 10,
  background: [255, 255, 255],
  maskRatio: 0.1,
  elapsedMs: 2,
  bubbles: [],
};

const capture = (capturedAt: number): RegionCapture => ({
  dataUrl: 'data:image/png;base64,AA==',
  width: 10,
  height: 10,
  scale: 1,
  partial: false,
  capturedAt,
});

beforeEach(() => {
  useInpaint.setState({ results: {}, errors: {}, pending: {} });
});

describe('freshInpaint', () => {
  it('chỉ trả kết quả khi khớp ảnh chụp hiện tại', () => {
    const entry = { result: RESULT, capturedAt: 1 };
    expect(freshInpaint(entry, capture(1))).toBe(entry);
    expect(freshInpaint(entry, capture(2))).toBeUndefined();
    expect(freshInpaint(entry, undefined)).toBeUndefined();
    expect(freshInpaint(undefined, capture(1))).toBeUndefined();
  });
});

describe('needsInpaint', () => {
  it('vùng mới → cần; đang chờ / đã có / đã lỗi với CÙNG ảnh → không', () => {
    const store = useInpaint.getState();
    expect(needsInpaint(useInpaint.getState(), 'a', 1)).toBe(true);

    store.setPending('a', 1);
    expect(needsInpaint(useInpaint.getState(), 'a', 1)).toBe(false);

    store.setPending('a', null);
    store.setResult('a', { result: RESULT, capturedAt: 1 });
    expect(needsInpaint(useInpaint.getState(), 'a', 1)).toBe(false);
    expect(needsInpaint(useInpaint.getState(), 'a', 2)).toBe(true); // chụp lại → làm lại

    store.setError('b', 'lỗi', 5);
    expect(needsInpaint(useInpaint.getState(), 'b', 5)).toBe(false);
    expect(needsInpaint(useInpaint.getState(), 'b', 6)).toBe(true); // lỗi của ảnh cũ không chặn ảnh mới
  });

  it('có kết quả mới → xoá lỗi cũ của vùng', () => {
    const store = useInpaint.getState();
    store.setError('a', 'lỗi', 1);
    store.setResult('a', { result: RESULT, capturedAt: 2 });
    expect(useInpaint.getState().errors).toEqual({});
  });
});
