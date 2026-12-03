import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';

import { glossaryItem } from '@/storage/settings';

import { CLIENT_HEADER } from './backendClient';
import { MAX_ITEMS_PER_REQUEST, translate } from './translate';

interface Call {
  url: string;
  body: { items: { id: string; text: string }[]; glossary: unknown[]; style: string; lang: string; context: string[] };
  headers: Headers;
}

/** Backend giả: dịch = "VI:" + chữ gốc. Ghi lại mọi lần gọi. */
function mockBackend(status = 200, override?: unknown) {
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as Call['body'];
      calls.push({ url: String(input), body, headers: new Headers(init?.headers) });
      const reply =
        override ??
        ({
          items: body.items.map((item) => ({ id: item.id, translation: `VI:${item.text}` })),
          provider: 'groq',
          model: 'openai/gpt-oss-120b',
          elapsedMs: 5,
        } as const);
      return new Response(JSON.stringify(reply), { status });
    }),
  );
  return calls;
}

afterEach(() => {
  vi.unstubAllGlobals();
  fakeBrowser.reset();
});

const REQUEST = {
  lang: 'ja' as const,
  style: 'manga' as const,
  items: [
    { id: 'r-1', text: 'おはよう！' },
    { id: 'r-2', text: '   ' },
    { id: 'r-3', text: 'ナルト、待って！' },
  ],
};

describe('translate', () => {
  it('nhiều mục hơn giới hạn → chia lô, lô sau mang ngữ cảnh từ lô trước', async () => {
    const calls = mockBackend();
    const count = MAX_ITEMS_PER_REQUEST + 3;
    const items = Array.from({ length: count }, (_, i) => ({ id: `r#${i}`, text: `câu ${i}` }));
    const result = await translate({ lang: 'ja', style: 'natural', items, context: ['trước'] });

    expect(calls.map((call) => call.body.items.length)).toEqual([MAX_ITEMS_PER_REQUEST, 3]);
    expect(calls[0]?.body.context).toEqual(['trước']);
    expect(calls[1]?.body.context).toEqual(['câu 35', 'câu 36', 'câu 37', 'câu 38', 'câu 39']);
    expect(result.items).toHaveLength(count);
    expect(result.items[count - 1]).toEqual({ id: `r#${count - 1}`, translation: `VI:câu ${count - 1}`, fromCache: false });
  });

  it('gửi một lần các mục có chữ (đúng thứ tự), mục rỗng trả ""', async () => {
    const calls = mockBackend();
    const result = await translate(REQUEST);

    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe('http://127.0.0.1:8000/translate');
    expect(calls[0]?.headers.get(CLIENT_HEADER)).toBe('extension');
    expect(calls[0]?.body.items.map((item) => item.id)).toEqual(['r-1', 'r-3']);
    expect(result.items).toEqual([
      { id: 'r-1', translation: 'VI:おはよう！', fromCache: false },
      { id: 'r-2', translation: '', fromCache: false },
      { id: 'r-3', translation: 'VI:ナルト、待って！', fromCache: false },
    ]);
    expect(result.provider).toBe('groq');
  });

  it('ngôn ngữ đích: gửi targetLang (mặc định vi); đổi đích → cache riêng, không lấy bản tiếng Việt', async () => {
    const calls = mockBackend();
    await translate(REQUEST);
    expect((calls[0]?.body as { targetLang?: string }).targetLang).toBe('vi');

    const english = await translate({ ...REQUEST, targetLang: 'en' });
    expect(calls).toHaveLength(2);
    expect((calls[1]?.body as { targetLang?: string }).targetLang).toBe('en');
    expect(english.items[0]?.fromCache).toBe(false);

    await translate({ ...REQUEST, targetLang: 'en' });
    expect(calls).toHaveLength(2); // lần 2 cùng đích → cache
  });

  it('lần 2 cùng chữ → lấy từ cache, KHÔNG gọi backend; force → gọi lại', async () => {
    const calls = mockBackend();
    await translate(REQUEST);
    const second = await translate(REQUEST);
    expect(calls).toHaveLength(1);
    expect(second.provider).toBe('cache');
    expect(second.items[0]?.fromCache).toBe(true);

    await translate({ ...REQUEST, force: true });
    expect(calls).toHaveLength(2);
  });

  it('đổi phong cách → khoá cache khác → dịch lại', async () => {
    const calls = mockBackend();
    await translate(REQUEST);
    await translate({ ...REQUEST, style: 'formal' });
    expect(calls).toHaveLength(2);
  });

  it('chỉ gửi mục từ điển có xuất hiện trong chữ', async () => {
    await glossaryItem.setValue('ナルト = Naruto\nサスケ = Sasuke');
    const calls = mockBackend();
    await translate(REQUEST);
    expect(calls[0]?.body.glossary).toEqual([{ source: 'ナルト', target: 'Naruto' }]);
  });

  it('503 (chưa có API key) → hiện nguyên hướng dẫn của backend', async () => {
    mockBackend(503, { detail: 'Chưa cấu hình LLM: tạo file backend/.env …' });
    await expect(translate(REQUEST)).rejects.toThrow('Chưa cấu hình LLM');
  });

  it('backend chưa chạy → hướng dẫn bật', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))));
    await expect(translate(REQUEST)).rejects.toThrow(/Không kết nối được backend/);
  });
});
