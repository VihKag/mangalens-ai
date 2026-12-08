import { describe, expect, it } from 'vitest';

import { isCloudBackendUrl, isValidBackendUrl, parseBackendUrl } from './backendUrl';

describe('parseBackendUrl', () => {
  it('backend trên máy: http://127.0.0.1, chuẩn hoá bỏ "/" cuối', () => {
    expect(parseBackendUrl(' http://127.0.0.1:8010/ ')).toEqual({ ok: true, url: 'http://127.0.0.1:8010' });
  });

  it('Hugging Face Space: chỉ https, đúng dạng <tài-khoản>-<space>.hf.space, không port', () => {
    expect(parseBackendUrl('https://vika-mangalens.hf.space/')).toEqual({
      ok: true,
      url: 'https://vika-mangalens.hf.space',
    });
    expect(parseBackendUrl('http://vika-mangalens.hf.space').ok).toBe(false);
    expect(parseBackendUrl('https://vika-mangalens.hf.space:8443').ok).toBe(false);
    expect(parseBackendUrl('https://a.b.hf.space').ok).toBe(false);
  });

  it('từ chối localhost, domain lạ, https cho máy local, URL có đường dẫn', () => {
    expect(parseBackendUrl('http://localhost:8000').ok).toBe(false);
    expect(parseBackendUrl('https://example.com').ok).toBe(false);
    expect(parseBackendUrl('https://127.0.0.1:8000').ok).toBe(false);
    expect(parseBackendUrl('https://vika-mangalens.hf.space/api').ok).toBe(false);
    expect(parseBackendUrl('https://evil.hf.space.example.com').ok).toBe(false);
  });
});

describe('isCloudBackendUrl / isValidBackendUrl', () => {
  it('nhận ra backend trên Space', () => {
    expect(isCloudBackendUrl('https://vika-mangalens.hf.space')).toBe(true);
    expect(isCloudBackendUrl('http://127.0.0.1:8000')).toBe(false);
    expect(isCloudBackendUrl('rác')).toBe(false);
    expect(isValidBackendUrl('https://vika-mangalens.hf.space')).toBe(true);
    expect(isValidBackendUrl('https://vika-mangalens.hf.space/')).toBe(false);
  });
});
