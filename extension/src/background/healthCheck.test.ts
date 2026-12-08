import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { backendTokenItem, backendUrlItem } from '@/storage/settings';

import { CLIENT_HEADER, CLIENT_HEADER_VALUE, TOKEN_HEADER } from './backendClient';
import { checkBackendHealth } from './healthCheck';

/** Thay fetch toàn cục bằng hàm giả trả về `body` với mã `status`. */
function mockFetch(status: number, body: unknown) {
  // Khai báo đủ tham số như fetch thật → test đọc được mock.calls[0][1] (RequestInit) có kiểu.
  const fetchMock = vi.fn(
    async (_input: RequestInfo | URL, _init?: RequestInit) => new Response(JSON.stringify(body), { status }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

afterEach(() => {
  vi.unstubAllGlobals();
  fakeBrowser.reset(); // xoá storage giả giữa các test
});

describe('checkBackendHealth', () => {
  it('backend MangaLens trả 200 → online, kèm version, có gửi header nhận diện', async () => {
    const fetchMock = mockFetch(200, { status: 'ok', service: 'mangalens-backend', version: '0.1.0' });
    const result = await checkBackendHealth();

    expect(result.status).toBe('online');
    expect(result.version).toBe('0.1.0');
    expect(result.url).toBe('http://127.0.0.1:8000/health'); // URL mặc định trong settings
    const init = fetchMock.mock.calls[0]?.[1];
    expect(new Headers(init?.headers).get(CLIENT_HEADER)).toBe(CLIENT_HEADER_VALUE);
  });

  it('chương trình KHÁC chiếm cổng, cũng trả 200 → offline với lý do rõ ràng', async () => {
    mockFetch(200, { hello: 'world' });
    const result = await checkBackendHealth();
    expect(result.status).toBe('offline');
    expect(result.error).toContain('chương trình khác');
  });

  it('cổng trả 404 → offline', async () => {
    mockFetch(404, { detail: 'Not Found' });
    const result = await checkBackendHealth();
    expect(result.status).toBe('offline');
    expect(result.error).toContain('HTTP 404');
  });

  it('không có gì chạy (fetch lỗi mạng) → offline "backend chưa chạy?"', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    const result = await checkBackendHealth();
    expect(result.status).toBe('offline');
    expect(result.error).toContain('backend chưa chạy');
  });

  it('backend trên Space: gửi token đã lưu; backend báo token sai → offline kèm hướng dẫn', async () => {
    await backendUrlItem.setValue('https://vika-mangalens.hf.space');
    await backendTokenItem.setValue('  s3cret-token-0123456789 ');
    const fetchMock = mockFetch(200, { status: 'ok', service: 'mangalens-backend', version: '0.1.0', auth: 'invalid' });
    const result = await checkBackendHealth();

    expect(result.url).toBe('https://vika-mangalens.hf.space/health');
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).get(TOKEN_HEADER)).toBe('s3cret-token-0123456789');
    expect(result.status).toBe('offline');
    expect(result.error).toContain('token');
  });

  it('chưa có token → không gửi header token', async () => {
    const fetchMock = mockFetch(200, { status: 'ok', service: 'mangalens-backend', auth: 'not-required' });
    expect((await checkBackendHealth()).status).toBe('online');
    expect(new Headers(fetchMock.mock.calls[0]?.[1]?.headers).has(TOKEN_HEADER)).toBe(false);
  });
});
