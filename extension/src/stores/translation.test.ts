import { describe, expect, it } from 'vitest';

import { freshTranslation, useTranslation } from './translation';

const ENTRY = { translation: 'Chào buổi sáng!', sourceText: 'おはよう！', provider: 'groq', fromCache: false };

describe('freshTranslation', () => {
  it('chỉ dùng khi chữ gốc hiện tại khớp chữ đã dịch', () => {
    expect(freshTranslation(ENTRY, 'おはよう！')).toBe(ENTRY);
    expect(freshTranslation(ENTRY, 'おはよう')).toBeUndefined(); // user sửa chữ OCR
    expect(freshTranslation(ENTRY, undefined)).toBeUndefined(); // chưa có OCR
    expect(freshTranslation(undefined, 'おはよう！')).toBeUndefined();
  });
});

describe('useTranslation', () => {
  it('kết quả mới xoá bản sửa tay cũ của vùng đó', () => {
    const store = useTranslation.getState();
    store.setEdit('r-1', 'bản sửa');
    store.setEdit('r-2', 'giữ nguyên');
    store.setResult('r-1', ENTRY);
    expect(useTranslation.getState().edits).toEqual({ 'r-2': 'giữ nguyên' });
    useTranslation.getState().setEdit('r-2', null);
    expect(useTranslation.getState().edits).toEqual({});
  });
});
