import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { CLIENT_HEADER, CLIENT_HEADER_VALUE } from './backendClient';
import { encodeBoxes, inpaintImage, isInpaintResponse, readBubbles } from './inpaint';

const PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';

const BACKEND_BODY = {
  engine: 'opencv-telea',
  image: PNG_DATA_URL,
  width: 1,
  height: 1,
  background: [255, 250, 240],
  maskRatio: 0.08,
  elapsedMs: 3.2,
  bubbles: [[0, 0, 40, 50], null],
};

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

describe('encodeBoxes', () => {
  it('nối khung bằng ; và làm tròn, không âm', () => {
    expect(
      encodeBoxes([
        [1, 2, 30, 40],
        [5.6, -1, 7.2, 8],
      ]),
    ).toBe('1,2,30,40;6,0,7,8');
  });
});

describe('readBubbles', () => {
  it('giữ khung hợp lệ, phần tử sai → null; thiếu hoặc lệch số khung → []', () => {
    expect(readBubbles([[1, 2, 3, 4], 'x', null], 3)).toEqual([[1, 2, 3, 4], null, null]);
    expect(readBubbles(undefined, 2)).toEqual([]);
    expect(readBubbles([[1, 2, 3, 4]], 2)).toEqual([]);
  });
});

describe('inpaintImage', () => {
  it('gửi POST /inpaint?boxes=… với body là ảnh + header, đổi `image` thành `dataUrl`', async () => {
    const calls = mockBackend(async () => json(200, BACKEND_BODY));
    const result = await inpaintImage({
      dataUrl: PNG_DATA_URL,
      boxes: [
        [1, 2, 30, 40],
        [5, 6, 7, 8],
      ],
    });

    expect(result).toEqual({
      engine: 'opencv-telea',
      dataUrl: PNG_DATA_URL,
      width: 1,
      height: 1,
      background: [255, 250, 240],
      maskRatio: 0.08,
      elapsedMs: 3.2,
      bubbles: [[0, 0, 40, 50], null],
    });
    const [call] = calls;
    expect(call?.url).toBe(`http://127.0.0.1:8000/inpaint?boxes=${encodeURIComponent('1,2,30,40;5,6,7,8')}`);
    expect(call?.init?.method).toBe('POST');
    const headers = new Headers(call?.init?.headers);
    expect(headers.get(CLIENT_HEADER)).toBe(CLIENT_HEADER_VALUE);
    expect(headers.get('Content-Type')).toBe('image/png');
    expect(call?.init?.body).toBeInstanceOf(Blob);
  });

  it('backend cũ (404) → câu hướng dẫn cập nhật', async () => {
    mockBackend(async () => json(404, { detail: 'Not Found' }));
    await expect(inpaintImage({ dataUrl: PNG_DATA_URL, boxes: [[0, 0, 1, 1]] })).rejects.toThrow(/chưa có API xoá chữ/);
  });

  it('lỗi 422 → kèm detail của FastAPI', async () => {
    mockBackend(async () => json(422, { detail: 'Tham số boxes không hợp lệ' }));
    await expect(inpaintImage({ dataUrl: PNG_DATA_URL, boxes: [[0, 0, 1, 1]] })).rejects.toThrow(
      'Xoá chữ lỗi 422: Tham số boxes không hợp lệ',
    );
  });

  it('mất kết nối → câu tiếng Việt', async () => {
    mockBackend(async () => {
      throw new TypeError('Failed to fetch');
    });
    await expect(inpaintImage({ dataUrl: PNG_DATA_URL, boxes: [[0, 0, 1, 1]] })).rejects.toThrow(/Không kết nối được backend/);
  });

  it('phản hồi sai định dạng → lỗi', async () => {
    mockBackend(async () => json(200, { ...BACKEND_BODY, image: 'javascript:alert(1)' }));
    await expect(inpaintImage({ dataUrl: PNG_DATA_URL, boxes: [[0, 0, 1, 1]] })).rejects.toThrow(/không đúng định dạng/);
  });
});

describe('isInpaintResponse', () => {
  it('chỉ nhận đúng hình dạng backend', () => {
    expect(isInpaintResponse(BACKEND_BODY)).toBe(true);
    expect(isInpaintResponse({ ...BACKEND_BODY, background: [1, 2] })).toBe(false);
    expect(isInpaintResponse(null)).toBe(false);
  });
});
