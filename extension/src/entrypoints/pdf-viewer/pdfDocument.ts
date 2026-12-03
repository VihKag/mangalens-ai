/**
 * Bọc pdf.js cho trình xem PDF (2026-12-03): mở file, vẽ một trang thành ảnh (blob URL JPEG).
 *
 * Worker + dữ liệu phụ (cmaps cho font CJK, font chuẩn, wasm giải mã JPX/JBIG2) nằm trong
 * extension (wxt.config.ts chép từ node_modules/pdfjs-dist khi build) — không tải gì từ mạng.
 */
import { getDocument, GlobalWorkerOptions, type PDFDocumentProxy } from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { browser } from 'wxt/browser';

GlobalWorkerOptions.workerSrc = workerUrl;

/** Gốc thư mục dữ liệu pdf.js trong extension (xem hook build:publicAssets ở wxt.config.ts). */
// Các file này không do WXT sinh ra nên không có trong kiểu PublicPath → ép kiểu getURL nhận string.
const getUrl = browser.runtime.getURL as (path: string) => string;
const dataUrl = (folder: string) => getUrl(`/pdfjs/${folder}/`);

export interface PageSize {
  /** Kích thước trang ở tỉ lệ 1 (đơn vị PDF ~ CSS px). */
  width: number;
  height: number;
}

export async function openPdf(data: ArrayBuffer): Promise<{ doc: PDFDocumentProxy; pages: PageSize[] }> {
  const doc = await getDocument({
    data: new Uint8Array(data),
    cMapUrl: dataUrl('cmaps'),
    cMapPacked: true,
    standardFontDataUrl: dataUrl('standard_fonts'),
    wasmUrl: dataUrl('wasm'),
    iccUrl: dataUrl('iccs'),
  }).promise;
  const pages: PageSize[] = [];
  for (let number = 1; number <= doc.numPages; number += 1) {
    const page = await doc.getPage(number);
    const viewport = page.getViewport({ scale: 1 });
    pages.push({ width: viewport.width, height: viewport.height });
  }
  return { doc, pages };
}

/** Vẽ trang `number` (từ 1) rộng `pixelWidth` px → blob URL ảnh JPEG (nhẹ hơn PNG nhiều, đủ nét cho OCR). */
export async function renderPage(doc: PDFDocumentProxy, number: number, pixelWidth: number): Promise<string> {
  const page = await doc.getPage(number);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: pixelWidth / base.width });
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.round(viewport.height);
  await page.render({ canvas, viewport }).promise;
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
  canvas.width = 0; // giải phóng bộ nhớ canvas ngay
  if (blob === null) throw new Error(`Không vẽ được trang ${number}.`);
  return URL.createObjectURL(blob);
}
