import { describe, expect, it } from 'vitest';

import { isPdfUrl, nextZoomWidth, pdfNameFromUrl, renderPixelWidth } from './pdfUrl';

describe('isPdfUrl', () => {
  it('http(s)/file kết thúc .pdf → true, kể cả có query / chữ hoa', () => {
    expect(isPdfUrl('https://example.com/manga/ch1.pdf')).toBe(true);
    expect(isPdfUrl('https://example.com/a/B.PDF?download=1#page=2')).toBe(true);
    expect(isPdfUrl('file:///D:/Truyen/tap%201.pdf')).toBe(true);
  });

  it('không phải PDF / URL lạ → false', () => {
    expect(isPdfUrl('https://example.com/viewer?file=a.pdf')).toBe(false);
    expect(isPdfUrl('chrome-extension://abc/pdf-viewer.html')).toBe(false);
    expect(isPdfUrl('not a url')).toBe(false);
    expect(isPdfUrl(undefined)).toBe(false);
  });
});

describe('pdfNameFromUrl', () => {
  it('lấy tên file cuối đường dẫn, giải mã %xx', () => {
    expect(pdfNameFromUrl('file:///D:/Truyen/tap%201.pdf')).toBe('tap 1.pdf');
    expect(pdfNameFromUrl('https://example.com/')).toBe('document.pdf');
  });
});

describe('renderPixelWidth / nextZoomWidth', () => {
  it('ít nhất gấp đôi bề rộng hiển thị, theo dpr nếu lớn hơn, không quá giới hạn', () => {
    expect(renderPixelWidth(800, 1)).toBe(1600);
    expect(renderPixelWidth(800, 2.5)).toBe(2000);
    expect(renderPixelWidth(1600, 3)).toBe(3000);
  });

  it('zoom ±100 px, kẹp 400–1600', () => {
    expect(nextZoomWidth(900, 1)).toBe(1000);
    expect(nextZoomWidth(400, -1)).toBe(400);
    expect(nextZoomWidth(1600, 1)).toBe(1600);
  });
});
