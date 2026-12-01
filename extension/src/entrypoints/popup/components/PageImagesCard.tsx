import type { PageImageStatsState } from '../usePageImageStats';

interface PageImagesCardProps {
  state: PageImageStatsState;
  onRefresh: () => void;
}

function Stat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-md bg-slate-50 px-2 py-1.5 text-center">
      <p className="text-base font-semibold text-slate-800">{value}</p>
      <p className="text-[11px] text-slate-500">{label}</p>
    </div>
  );
}

/** Thẻ "Trang hiện tại" trong popup: số ảnh truyện / đã chọn / đang thấy. */
export function PageImagesCard({ state, onRefresh }: PageImagesCardProps) {
  return (
    <section className="rounded-lg border border-slate-200 p-3 text-sm">
      <div className="flex items-center justify-between">
        <h2 className="font-medium text-slate-700">Trang hiện tại</h2>
        <button
          type="button"
          onClick={onRefresh}
          disabled={state.kind === 'loading'}
          aria-label="Cập nhật số liệu trang"
          title="Cập nhật"
          className="rounded px-1 text-slate-500 hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40"
        >
          ↻
        </button>
      </div>

      {state.kind === 'loading' && <p className="mt-2 text-xs text-slate-500">Đang hỏi trang…</p>}

      {state.kind === 'inactive' && (
        <p className="mt-2 text-xs text-slate-500">
          MangaLens chưa chạy trên trang này. Bấm "Kích hoạt trên trang này" hoặc Alt+Shift+L.
        </p>
      )}

      {state.kind === 'error' && (
        <p role="alert" className="mt-2 rounded bg-red-50 px-2 py-1 text-xs text-red-700">
          Không đọc được số liệu: {state.message}
        </p>
      )}

      {state.kind === 'ready' && (
        <>
          <div className="mt-2 grid grid-cols-3 gap-2">
            <Stat label="ảnh truyện" value={state.stats.detected} />
            <Stat label="đã chọn" value={state.stats.selected} />
            <Stat label="đang thấy" value={state.stats.visible ?? '—'} />
          </div>
          <p className="mt-2 text-xs text-slate-500">
            {state.stats.panelOpen
              ? state.stats.isPicking
                ? 'Panel đang mở · đang ở chế độ chọn ảnh'
                : 'Panel đang mở'
              : 'Panel đang đóng · số liệu vừa quét lại'}
            {state.stats.skipped > 0 && ` · bỏ qua ${state.stats.skipped} ảnh`}
          </p>
        </>
      )}
    </section>
  );
}
