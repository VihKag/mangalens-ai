import { describe, expect, it } from 'vitest';

import type { OcrResult } from '@/messaging/protocol';

import { blockTexts, collapseResults, expandItems, joinParagraphs, splitParagraphs } from './blocks';

describe('splitParagraphs / joinParagraphs', () => {
  it('tách theo dòng trống, giữ xuống dòng trong đoạn, bỏ đoạn rỗng', () => {
    expect(splitParagraphs('a\nb\n\n c \n \n\n')).toEqual(['a\nb', 'c']);
    expect(splitParagraphs('')).toEqual([]);
    expect(joinParagraphs(['x', 'y'])).toBe('x\n\ny');
  });
});

describe('expandItems / collapseResults', () => {
  it('vùng nhiều đoạn → mục id#i; gộp lại đúng thứ tự', () => {
    const items = expandItems([
      { id: 'r1', text: 'おい！\n待てよ\n\nなんだ' },
      { id: 'r2', text: '遅いぞ' },
    ]);
    expect(items).toEqual([
      { id: 'r1#0', text: 'おい！\n待てよ' },
      { id: 'r1#1', text: 'なんだ' },
      { id: 'r2', text: '遅いぞ' },
    ]);
    const merged = collapseResults(
      ['r1', 'r2'],
      [
        { id: 'r1#1', translation: 'Gì vậy', fromCache: true },
        { id: 'r2', translation: 'Chậm quá', fromCache: true },
        { id: 'r1#0', translation: 'Này!\nĐợi đã', fromCache: false },
      ],
    );
    expect(merged.get('r1')).toEqual({ translation: 'Này!\nĐợi đã\n\nGì vậy', fromCache: false });
    expect(merged.get('r2')).toEqual({ translation: 'Chậm quá', fromCache: true });
  });

  it('id vùng có sẵn dấu # vẫn gộp đúng', () => {
    const merged = collapseResults(['a#b'], [{ id: 'a#b', translation: 'x', fromCache: false }]);
    expect(merged.get('a#b')?.translation).toBe('x');
  });
});

const OCR: OcrResult = {
  lang: 'ja',
  engine: 'paddleocr',
  text: 'A1\nA2\n\nB1',
  elapsedMs: 1,
  image: { width: 400, height: 200 },
  lines: [
    { text: 'A1', score: 1, box: [300, 10, 330, 110] },
    { text: 'A2', score: 1, box: [260, 10, 290, 110] },
    { text: 'B1', score: 1, box: [20, 10, 50, 110] },
  ],
  blocks: [
    { box: [260, 10, 330, 110], lines: [0, 1], vertical: true },
    { box: [20, 10, 50, 110], lines: [2], vertical: true },
  ],
};

describe('blockTexts', () => {
  it('số đoạn = số khối → mỗi đoạn kèm khung dòng của khối', () => {
    expect(blockTexts('Một\n\nHai', OCR)).toEqual([
      {
        text: 'Một',
        boxes: [
          [300, 10, 330, 110],
          [260, 10, 290, 110],
        ],
        lines: [0, 1],
      },
      { text: 'Hai', boxes: [[20, 10, 50, 110]], lines: [2] },
    ]);
  });

  it('lệch số đoạn / không có blocks / 1 khối → null', () => {
    expect(blockTexts('Một đoạn thôi', OCR)).toBeNull();
    expect(blockTexts('Một\n\nHai', { ...OCR, blocks: undefined })).toBeNull();
    expect(blockTexts('Một', { ...OCR, blocks: [OCR.blocks![0]!] })).toBeNull();
  });
});
