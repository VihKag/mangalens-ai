import { describe, expect, it } from 'vitest';

import { parseGlossary, relevantGlossary } from './glossary';

describe('parseGlossary', () => {
  it('đọc "gốc = dịch # ghi chú", bỏ dòng trống, báo dòng sai', () => {
    const result = parseGlossary('ナルト = Naruto  # nhân vật chính\n\n木ノ葉=Làng Lá\nchỉ có chữ\n= thiếu gốc\n# chỉ ghi chú');
    expect(result.entries).toEqual([
      { source: 'ナルト', target: 'Naruto', note: 'nhân vật chính' },
      { source: '木ノ葉', target: 'Làng Lá' },
    ]);
    expect(result.invalidLines).toEqual([4, 5]);
  });
});

describe('relevantGlossary', () => {
  it('chỉ giữ mục xuất hiện trong chữ cần dịch', () => {
    const entries = [
      { source: 'ナルト', target: 'Naruto' },
      { source: 'サスケ', target: 'Sasuke' },
    ];
    expect(relevantGlossary(entries, ['ナルト、待って！'])).toEqual([{ source: 'ナルト', target: 'Naruto' }]);
  });
});
