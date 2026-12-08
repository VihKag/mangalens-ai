import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import type { OcrResult } from '@/messaging/protocol';

import { CLIENT_HEADER, CLIENT_HEADER_VALUE } from './backendClient';
import { isOcrResult, ocrImage } from './ocr';

/** PNG 1×1 trong suốt — chỉ cần là "ảnh" dạng data URL hợp lệ. */
const PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

const GOOD_RESULT: OcrResult = {
  lang: 'ko',
  engine: 'paddleocr',
  text: '안녕하세요!',
  elapsedMs: 1270.6,
  image: { width: 1, height: 1 },
  lines: [{ text: '안녕하세요!', score: 1, box: [0, 0, 1, 1] }],
};

/**
 * fetch giả: data URL → đọc thật (ocrImage dùng fetch để đổi data URL thành Blob);
 * mọi URL khác (backend) → gọi `backend` để test quyết định phản hồi.
 */
function mockBackend(backend: (url: string, init?: RequestInit) => Promise<Response>) {
  const realFetch = globalThis.fetch;
  const calls: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.startsWith('data:')) return realFetch(url);
      calls.push({ url, init });
      return backend(url, init);
    }),
  );
  return calls;
}

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });

afterEach(() => {
  vi.unstubAllGlobals();
  fakeBrowser.reset();
});

describe('ocrImage', () => {
  it('gửi POST /ocr?lang=… với body là ảnh + header nhận diện, trả kết quả backend', async () => {
    const calls = mockBackend(async () => json(200, GOOD_RESULT));
    const result = await ocrImage({ dataUrl: PNG_DATA_URL, lang: 'ko' });

    expect(result).toEqual(GOOD_RESULT);
    expect(calls).toHaveLength(1);
    const [call] = calls;
    expect(call?.url).toBe('http://127.0.0.1:8000/ocr?lang=ko');
    expect(call?.init?.method).toBe('POST');
    const headers = new Headers(call?.init?.headers);
    expect(headers.get(CLIENT_HEADER)).toBe(CLIENT_HEADER_VALUE);
    expect(headers.get('Content-Type')).toBe('image/png');
    expect(call?.init?.body).toBeInstanceOf(Blob);
    expect((call?.init?.body as Blob).size).toBeGreaterThan(0);
  });

  it('backend chưa chạy → hướng dẫn cách bật', async () => {
    mockBackend(async () => Promise.reject(new TypeError('Failed to fetch')));
    await expect(ocrImage({ dataUrl: PNG_DATA_URL, lang: 'ja' })).rejects.toThrow(/Không kết nối được backend/);
  });

  it('quá thời gian chờ → báo timeout', async () => {
    mockBackend(async () => Promise.reject(new DOMException('timed out', 'TimeoutError')));
    await expect(ocrImage({ dataUrl: PNG_DATA_URL, lang: 'ja' })).rejects.toThrow(/quá 60 giây/);
  });

  it('lỗi 400 từ backend → hiện nguyên câu `detail`', async () => {
    mockBackend(async () => json(400, { detail: 'Không đọc được ảnh (chỉ nhận PNG, JPEG, WebP).' }));
    await expect(ocrImage({ dataUrl: PNG_DATA_URL, lang: 'ja' })).rejects.toThrow(
      'Backend báo lỗi 400: Không đọc được ảnh (chỉ nhận PNG, JPEG, WebP).',
    );
  });

  it('404 → cổng đang chạy chương trình khác', async () => {
    mockBackend(async () => json(404, { detail: 'Not Found' }));
    await expect(ocrImage({ dataUrl: PNG_DATA_URL, lang: 'ja' })).rejects.toThrow(/không có API OCR/);
  });

  it('200 nhưng sai định dạng → không tin, báo lỗi', async () => {
    mockBackend(async () => json(200, { hello: 'world' }));
    await expect(ocrImage({ dataUrl: PNG_DATA_URL, lang: 'ja' })).rejects.toThrow(/không đúng định dạng/);
  });
});

describe('ocrImage — cache', () => {
  it('cùng ảnh + cùng ngôn ngữ → lần 2 không gọi backend; khác ngôn ngữ → gọi lại', async () => {
    const calls = mockBackend(async () => json(200, GOOD_RESULT));
    await ocrImage({ dataUrl: PNG_DATA_URL, lang: 'ko' });
    expect(await ocrImage({ dataUrl: PNG_DATA_URL, lang: 'ko' })).toEqual(GOOD_RESULT);
    expect(calls).toHaveLength(1);
    await ocrImage({ dataUrl: PNG_DATA_URL, lang: 'ja' });
    expect(calls).toHaveLength(2);
  });

  it('lỗi không được cache → lần sau gọi backend lại', async () => {
    let fail = true;
    const calls = mockBackend(async () => (fail ? json(500, { detail: 'x' }) : json(200, GOOD_RESULT)));
    await expect(ocrImage({ dataUrl: PNG_DATA_URL, lang: 'ko' })).rejects.toThrow();
    fail = false;
    expect(await ocrImage({ dataUrl: PNG_DATA_URL, lang: 'ko' })).toEqual(GOOD_RESULT);
    expect(calls).toHaveLength(2);
  });
});

describe('isOcrResult', () => {
  it('chấp nhận đúng định dạng, từ chối box thiếu phần tử', () => {
    expect(isOcrResult(GOOD_RESULT)).toBe(true);
    expect(isOcrResult({ ...GOOD_RESULT, lines: [{ text: 'a', score: 1, box: [0, 0, 1] }] })).toBe(false);
    expect(isOcrResult(null)).toBe(false);
    // Phase 9.1: blocks tuỳ chọn; có thì chỉ số dòng phải hợp lệ.
    expect(isOcrResult({ ...GOOD_RESULT, blocks: [{ box: [0, 0, 1, 1], lines: [0], vertical: false }] })).toBe(true);
    expect(isOcrResult({ ...GOOD_RESULT, blocks: [{ box: [0, 0, 1, 1], lines: [1], vertical: false }] })).toBe(false);
    expect(isOcrResult({ ...GOOD_RESULT, blocks: 'x' })).toBe(false);
  });
});
