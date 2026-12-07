import { describe, expect, it } from 'vitest';

import { describeProgress, formatElapsed, regionStage, waitHint } from './progress';

const idle = { kind: 'idle' };

describe('describeProgress', () => {
  it('lượt dịch đang chụp: bước 1/3, đếm vùng đang chụp', () => {
    const view = describeProgress({
      kind: 'translate',
      capture: { kind: 'working', done: 1, total: 4 },
      ocr: idle,
      translate: idle,
    });
    expect(view).toMatchObject({ stage: 'capture', stepIndex: 0, stepCount: 3, label: 'Chụp 2/4' });
    expect(view.fraction).toBeCloseTo(0.25 / 3);
  });

  it('lượt dịch đang đọc chữ: bước 2/3, tỉ lệ cộng dồn', () => {
    const view = describeProgress({
      kind: 'translate',
      capture: { kind: 'done' },
      ocr: { kind: 'working', done: 2, total: 4 },
      translate: idle,
    });
    expect(view).toMatchObject({ stage: 'ocr', stepIndex: 1, label: 'Đọc chữ 3/4' });
    expect(view.fraction).toBeCloseTo((1 + 0.5) / 3);
  });

  it('đang dịch: một request duy nhất → không đo được %', () => {
    const view = describeProgress({
      kind: 'translate',
      capture: { kind: 'done' },
      ocr: { kind: 'done' },
      translate: { kind: 'working', total: 3 },
    });
    expect(view).toMatchObject({ stage: 'translate', stepIndex: 2, label: 'Dịch 3 vùng', fraction: null });
  });

  it('lượt đọc chữ chỉ có 2 bước; bước dịch của lượt khác không tính', () => {
    const view = describeProgress({
      kind: 'ocr',
      capture: idle,
      ocr: { kind: 'working', done: 0, total: 1 },
      translate: { kind: 'working', total: 1 },
    });
    expect(view).toMatchObject({ stage: 'ocr', stepIndex: 1, stepCount: 2, label: 'Đọc chữ 1/1' });
    expect(view.fraction).toBeCloseTo(0.5);
  });

  it('khoảnh khắc chuyển bước (chưa bước nào báo working) → bước đầu', () => {
    const view = describeProgress({ kind: 'translate', capture: idle, ocr: idle, translate: idle });
    expect(view).toMatchObject({ stage: 'capture', stepIndex: 0, label: 'Chụp', fraction: 0 });
  });
});

describe('waitHint', () => {
  it('chỉ nhắn khi bước chờ lâu hơn ngưỡng', () => {
    expect(waitHint('ocr', 2000)).toBeNull();
    expect(waitHint('ocr', 7000)).toContain('model OCR');
    expect(waitHint('translate', 9000)).toContain('Gemini');
    expect(waitHint('capture', 6000)).toContain('cuộn trang');
  });
});

describe('formatElapsed', () => {
  it('dưới 10 s có một số lẻ (dấu phẩy), sau đó làm tròn giây, quá 60 s ra phút', () => {
    expect(formatElapsed(4200)).toBe('4,2 s');
    expect(formatElapsed(23_900)).toBe('23 s');
    expect(formatElapsed(65_000)).toBe('1 phút 5 s');
    expect(formatElapsed(-5)).toBe('0,0 s');
  });
});

describe('regionStage', () => {
  const none = { hasCapture: false, hasOcr: false, hasTranslation: false };
  it('đi lần lượt chụp → đọc chữ → dịch', () => {
    expect(regionStage('translate', none)).toBe('capture');
    expect(regionStage('translate', { ...none, hasCapture: true })).toBe('ocr');
    expect(regionStage('translate', { hasCapture: true, hasOcr: true, hasTranslation: false })).toBe('translate');
    expect(regionStage('translate', { hasCapture: true, hasOcr: true, hasTranslation: true })).toBeNull();
  });

  it('lượt chụp / đọc chữ dừng ở bước của nó', () => {
    expect(regionStage('capture', { ...none, hasCapture: true })).toBeNull();
    expect(regionStage('ocr', { ...none, hasCapture: true, hasOcr: true })).toBeNull();
  });
});
