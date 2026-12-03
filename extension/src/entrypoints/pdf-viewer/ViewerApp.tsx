import type { PDFDocumentProxy } from 'pdfjs-dist';
import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';

import { nextZoomWidth, pdfNameFromUrl, renderPixelWidth } from '@/features/pdf/pdfUrl';
import { loadPdf } from '@/lib/pdfStore';

import { openPdf, renderPage, type PageSize } from './pdfDocument';

/** Khoảng cách (px) phía trên/dưới màn hình bắt đầu vẽ trước trang sắp cuộn tới. */
const PRELOAD_MARGIN = '1500px';
const DEFAULT_WIDTH = 900;

type LoadState =
  | { kind: 'empty'; message?: string }
  | { kind: 'loading'; name: string }
  | { kind: 'ready'; name: string; doc: PDFDocumentProxy; pages: PageSize[] }
  | { kind: 'error'; message: string };

interface RenderedPage {
  url: string;
  /** Bề rộng ảnh đã vẽ (px) — phóng to quá mức này thì vẽ lại cho nét. */
  pixelWidth: number;
}

/** Đọc ?id= (file background đã tải) hoặc ?file= (URL cần tải) trên thanh địa chỉ. */
async function loadFromQuery(): Promise<{ data: ArrayBuffer; name: string } | { error: string } | null> {
  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  if (id !== null) {
    const stored = await loadPdf(id);
    if (stored !== null) return stored;
    return { error: 'File PDF tạm đã bị xoá. Mở lại trang PDF gốc rồi kích hoạt MangaLens, hoặc chọn file.' };
  }
  const file = params.get('file');
  if (file === null) return null;
  try {
    const response = await fetch(file);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return { data: await response.arrayBuffer(), name: pdfNameFromUrl(file) };
  } catch {
    const hint = file.startsWith('file:')
      ? 'File trên máy: bật "Cho phép truy cập URL tệp" (Allow access to file URLs) trong chi tiết extension rồi kích hoạt lại, hoặc chọn file bên dưới.'
      : 'Không tải lại được file này — hãy tải file về máy rồi chọn file bên dưới.';
    return { error: `Không mở được ${pdfNameFromUrl(file)}. ${hint}` };
  }
}

interface ViewerAppProps {
  /** Mở lại panel MangaLens (đã đóng bằng ✕). */
  onShowPanel: () => void;
}

/** Trình xem PDF của MangaLens: mỗi trang là một <img> → chọn vùng / dịch như ảnh truyện trên web. */
export function ViewerApp({ onShowPanel }: ViewerAppProps) {
  const [state, setState] = useState<LoadState>({ kind: 'empty' });
  const [width, setWidth] = useState(() => Math.max(320, Math.min(DEFAULT_WIDTH, window.innerWidth - 32)));
  const [rendered, setRendered] = useState<Record<number, RenderedPage>>({});
  const [wanted, setWanted] = useState<Set<number>>(() => new Set());
  const [isDragging, setIsDragging] = useState(false);
  const renderingRef = useRef(false);

  const openData = useCallback(async (data: ArrayBuffer, name: string) => {
    setState({ kind: 'loading', name });
    setRendered((old) => {
      Object.values(old).forEach((page) => URL.revokeObjectURL(page.url));
      return {};
    });
    setWanted(new Set());
    try {
      const { doc, pages } = await openPdf(data);
      document.title = `${name} — MangaLens`;
      setState({ kind: 'ready', name, doc, pages });
    } catch (err: unknown) {
      setState({ kind: 'error', message: `Không đọc được PDF: ${err instanceof Error ? err.message : String(err)}` });
    }
  }, []);

  useEffect(() => {
    void loadFromQuery().then((result) => {
      if (result === null) return;
      if ('error' in result) setState({ kind: 'empty', message: result.error });
      else void openData(result.data, result.name);
    });
  }, [openData]);

  // Trang nào sắp lên màn hình → cần vẽ (IntersectionObserver trên khung giữ chỗ của từng trang).
  const observerRef = useRef<IntersectionObserver | null>(null);
  if (observerRef.current === null) {
    observerRef.current = new IntersectionObserver(
      (entries) => {
        const shown = entries.filter((entry) => entry.isIntersecting);
        if (shown.length === 0) return;
        setWanted((old) => {
          const next = new Set(old);
          for (const entry of shown) next.add(Number((entry.target as HTMLElement).dataset.page));
          return next;
        });
      },
      { rootMargin: `${PRELOAD_MARGIN} 0px` },
    );
  }
  useEffect(() => () => observerRef.current?.disconnect(), []);
  const observePage = useCallback((element: HTMLElement | null) => {
    if (element !== null) observerRef.current?.observe(element);
  }, []);

  // Vẽ lần lượt (một trang mỗi lúc) các trang cần mà chưa có / chưa đủ nét ở mức zoom hiện tại.
  const [renderTick, setRenderTick] = useState(0);
  useEffect(() => {
    if (state.kind !== 'ready' || renderingRef.current) return;
    const pixelWidth = renderPixelWidth(width, window.devicePixelRatio);
    const next = [...wanted].sort((a, b) => a - b).find((number) => (rendered[number]?.pixelWidth ?? 0) < pixelWidth);
    if (next === undefined) return;
    renderingRef.current = true;
    const doc = state.doc;
    renderPage(doc, next, pixelWidth)
      .then((url) =>
        setRendered((old) => {
          const previous = old[next];
          if (previous !== undefined) URL.revokeObjectURL(previous.url);
          return { ...old, [next]: { url, pixelWidth } };
        }),
      )
      .catch((err: unknown) => console.warn('[MangaLens] render page failed', next, err))
      .finally(() => {
        renderingRef.current = false;
        setRenderTick((tick) => tick + 1); // chạy lại effect để vẽ trang kế tiếp
      });
  }, [state, wanted, rendered, width, renderTick]);

  function handleFile(file: File | undefined) {
    if (file === undefined) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setState({ kind: 'empty', message: `"${file.name}" không phải file PDF.` });
      return;
    }
    void file.arrayBuffer().then((data) => openData(data, file.name));
  }

  function handleDrop(event: DragEvent) {
    event.preventDefault();
    setIsDragging(false);
    handleFile(event.dataTransfer.files[0]);
  }

  const name = state.kind === 'ready' || state.kind === 'loading' ? state.name : 'PDF';

  return (
    <div
      className="min-h-screen font-sans text-sm text-white"
      onDragOver={(event) => {
        event.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
    >
      <header className="sticky top-0 z-10 flex items-center gap-2 bg-neutral-900/95 px-3 py-2 shadow">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-brand-600 text-xs font-bold">
          ML
        </span>
        <p className="min-w-0 flex-1 truncate font-medium" title={name}>
          {name}
          {state.kind === 'ready' && <span className="ml-2 text-neutral-400">{state.pages.length} trang</span>}
        </p>
        <button
          type="button"
          onClick={() => setWidth((current) => nextZoomWidth(current, -1))}
          className="rounded px-2 py-1 hover:bg-neutral-700"
          aria-label="Thu nhỏ"
        >
          −
        </button>
        <span className="w-14 text-center text-xs text-neutral-300">{width}px</span>
        <button
          type="button"
          onClick={() => setWidth((current) => nextZoomWidth(current, 1))}
          className="rounded px-2 py-1 hover:bg-neutral-700"
          aria-label="Phóng to"
        >
          +
        </button>
        <label className="cursor-pointer rounded bg-neutral-700 px-2 py-1 whitespace-nowrap hover:bg-neutral-600">
          📂 Mở file
          <input
            type="file"
            accept="application/pdf,.pdf"
            className="hidden"
            onChange={(event: ChangeEvent<HTMLInputElement>) => handleFile(event.target.files?.[0])}
          />
        </label>
        <button
          type="button"
          onClick={onShowPanel}
          className="rounded bg-brand-600 px-2 py-1 whitespace-nowrap hover:bg-brand-700"
        >
          MangaLens
        </button>
      </header>

      {state.kind !== 'ready' && (
        <div className="mx-4 mt-16 space-y-3 rounded-xl bg-neutral-800 p-6 text-center sm:mx-auto sm:max-w-lg">
          {state.kind === 'loading' && <p>Đang mở {state.name}…</p>}
          {state.kind === 'error' && <p className="text-red-300">{state.message}</p>}
          {state.kind === 'empty' && (
            <>
              {state.message !== undefined && <p className="text-amber-300">{state.message}</p>}
              <p>Kéo thả file PDF vào đây, hoặc bấm “📂 Mở file”.</p>
              <p className="text-xs text-neutral-400">
                Mỗi trang hiện thành ảnh → dùng panel MangaLens (góc phải dưới) để khoanh vùng hoặc “🖼 Dịch ảnh đang
                thấy” như trên web truyện.
              </p>
            </>
          )}
        </div>
      )}

      {state.kind === 'ready' && (
        <main className="flex flex-col items-center gap-3 py-4" style={{ paddingBottom: '50vh' }}>
          {state.pages.map((size, index) => {
            const number = index + 1;
            const page = rendered[number];
            return (
              <div
                key={number}
                ref={observePage}
                data-page={number}
                className="relative max-w-full bg-white shadow-lg"
                style={{ width, aspectRatio: `${size.width} / ${size.height}` }}
              >
                {page === undefined ? (
                  <span className="absolute inset-0 flex items-center justify-center text-neutral-400">
                    Trang {number}…
                  </span>
                ) : (
                  <img
                    src={page.url}
                    alt={`Trang ${number}`}
                    data-pdf-page={number}
                    draggable={false}
                    className="block h-full w-full select-none"
                  />
                )}
              </div>
            );
          })}
        </main>
      )}

      {isDragging && (
        <div className="pointer-events-none fixed inset-0 z-20 flex items-center justify-center bg-brand-600/30 text-lg font-semibold">
          Thả file PDF để mở
        </div>
      )}
    </div>
  );
}
