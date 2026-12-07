import { describe, expect, it } from 'vitest';

import { matchShortcut, type KeyInput, type ShortcutContext } from './shortcuts';

function key(overrides: Partial<KeyInput>): KeyInput {
  return { code: '', key: '', altKey: false, shiftKey: false, ctrlKey: false, metaKey: false, ...overrides };
}

const editing: ShortcutContext = { isDrawing: true, hasActiveRegion: true };
const idle: ShortcutContext = { isDrawing: false, hasActiveRegion: false };

describe('matchShortcut', () => {
  it('Alt+Shift+R bật/tắt chế độ khoanh vùng (theo code, kể cả khi key là "®")', () => {
    expect(matchShortcut(key({ code: 'KeyR', key: '®', altKey: true, shiftKey: true }), idle)).toEqual({
      type: 'toggle-region-mode',
    });
  });

  it('Alt+Shift+C chụp tất cả', () => {
    expect(matchShortcut(key({ code: 'KeyC', key: 'C', altKey: true, shiftKey: true }), idle)).toEqual({
      type: 'capture-all',
    });
  });

  it('Alt+Shift+O đọc chữ tất cả vùng', () => {
    expect(matchShortcut(key({ code: 'KeyO', key: 'O', altKey: true, shiftKey: true }), idle)).toEqual({
      type: 'ocr-all',
    });
  });

  it('Alt+Shift+T dịch tất cả vùng', () => {
    expect(matchShortcut(key({ code: 'KeyT', key: 'T', altKey: true, shiftKey: true }), idle)).toEqual({
      type: 'translate-all',
    });
  });

  it('Alt+Shift+N thu nhỏ / mở rộng panel', () => {
    expect(matchShortcut(key({ code: 'KeyN', key: 'N', altKey: true, shiftKey: true }), idle)).toEqual({
      type: 'toggle-panel',
    });
  });

  it('Alt+Shift+H ẩn/hiện bản dịch trên trang', () => {
    expect(matchShortcut(key({ code: 'KeyH', key: 'H', altKey: true, shiftKey: true }), idle)).toEqual({
      type: 'toggle-translations',
    });
  });

  it('Alt+Shift+A dịch ảnh đang thấy (9.3)', () => {
    expect(matchShortcut(key({ code: 'KeyA', key: 'A', altKey: true, shiftKey: true }), idle)).toEqual({
      type: 'translate-visible-images',
    });
  });

  it('Ctrl / Cmd → luôn bỏ qua (để trình duyệt xử lý)', () => {
    expect(matchShortcut(key({ code: 'KeyC', key: 'c', ctrlKey: true }), editing)).toBeNull();
    expect(matchShortcut(key({ code: 'KeyR', key: 'r', altKey: true, shiftKey: true, metaKey: true }), idle)).toBeNull();
  });

  it('Delete / Backspace xoá vùng đang chỉnh', () => {
    expect(matchShortcut(key({ key: 'Delete' }), editing)).toEqual({ type: 'delete-active' });
    expect(matchShortcut(key({ key: 'Backspace' }), editing)).toEqual({ type: 'delete-active' });
  });

  it('mũi tên dịch 1 px, giữ Shift dịch 10 px', () => {
    expect(matchShortcut(key({ key: 'ArrowLeft' }), editing)).toEqual({ type: 'nudge', dx: -1, dy: 0 });
    expect(matchShortcut(key({ key: 'ArrowDown', shiftKey: true }), editing)).toEqual({ type: 'nudge', dx: 0, dy: 10 });
  });

  it('không có vùng đang chỉnh → mũi tên / Delete thuộc về trang', () => {
    expect(matchShortcut(key({ key: 'ArrowRight' }), idle)).toBeNull();
    expect(matchShortcut(key({ key: 'Delete' }), { isDrawing: true, hasActiveRegion: false })).toBeNull();
  });

  it('phím thường khác → null', () => {
    expect(matchShortcut(key({ code: 'KeyA', key: 'a' }), editing)).toBeNull();
  });
});
