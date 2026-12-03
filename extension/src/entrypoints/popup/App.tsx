import { useState } from 'react';
import { browser } from 'wxt/browser';

import { BrandHeader } from '@/components/BrandHeader';
import { StyleSelect } from '@/components/settings/StyleSelect';
import { useStorageItem } from '@/hooks/useStorageItem';
import { getActiveTabId } from '@/lib/contentScript';
import { sendToBackground } from '@/messaging/core';
import { translationStyleItem } from '@/storage/settings';
import { isTranslationStyle } from '@/types/settings';

import { BackendStatusBadge } from './components/BackendStatusBadge';
import { PageImagesCard } from './components/PageImagesCard';
import { useBackendHealth } from './useBackendHealth';
import { usePageImageStats } from './usePageImageStats';

/** Mở trình xem PDF trống (chọn / kéo thả file từ máy) trong tab mới. */
async function openPdfViewerTab(): Promise<void> {
  await browser.tabs.create({ url: browser.runtime.getURL('/pdf-viewer.html') });
  window.close();
}

/** Mở options page (tab mới, hoặc focus tab đang mở) rồi đóng popup. */
async function openSettings(): Promise<void> {
  await browser.runtime.openOptionsPage();
  window.close();
}

type ActivateState = { kind: 'idle' } | { kind: 'working' } | { kind: 'error'; message: string };

/**
 * Popup của extension.
 * Popup bị huỷ mỗi khi đóng → mọi thứ cần giữ lại phải nằm trong storage,
 * không được để trong React state.
 */
function App() {
  const style = useStorageItem(translationStyleItem, isTranslationStyle);
  const backend = useBackendHealth();
  const page = usePageImageStats();
  const [activate, setActivate] = useState<ActivateState>({ kind: 'idle' });

  // Nhãn nút theo trạng thái trang: chưa có content script / panel đã đóng / panel đang mở.
  const activateLabel =
    page.state.kind !== 'ready'
      ? 'Kích hoạt trên trang này'
      : page.state.stats.panelOpen
        ? 'Xem panel trên trang'
        : 'Mở lại panel';

  async function handleActivate() {
    setActivate({ kind: 'working' });
    try {
      const tabId = await getActiveTabId();
      // Background quyết định inject mới hay chỉ hiện lại UI (xem background/activateTab.ts).
      await sendToBackground('bg:activateTab', { tabId });
      window.close(); // đóng popup để user thấy UI trên trang
    } catch (err: unknown) {
      setActivate({ kind: 'error', message: err instanceof Error ? err.message : String(err) });
    }
  }

  return (
    <main className="w-80 space-y-4 bg-white p-4 font-sans text-slate-800">
      <BrandHeader />

      <PageImagesCard state={page.state} onRefresh={() => void page.refresh()} />

      <BackendStatusBadge
        status={backend.status}
        detail={backend.detail}
        onRefresh={() => void backend.refresh()}
      />

      <StyleSelect
        value={style.value}
        onChange={(next) => void style.setValue(next)}
        disabled={!style.isLoaded}
      />

      {style.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
          {style.error}
        </p>
      )}

      <div className="space-y-2">
        <button
          type="button"
          onClick={() => void handleActivate()}
          disabled={activate.kind === 'working'}
          className="w-full rounded-lg bg-brand-600 px-3 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:cursor-wait disabled:opacity-70"
        >
          {activate.kind === 'working' ? 'Đang kích hoạt…' : activateLabel}
        </button>

        {activate.kind === 'error' && (
          <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
            {activate.message}
          </p>
        )}

        <button
          type="button"
          onClick={() => void openPdfViewerTab()}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          📄 Mở file PDF
        </button>

        <p className="text-center text-xs text-slate-400">
          Phím tắt: Alt+Shift+L · Tab đang mở PDF: kích hoạt để dịch trong trình xem của MangaLens
        </p>
      </div>

      <footer className="border-t border-slate-100 pt-3 text-right">
        <button
          type="button"
          onClick={() => void openSettings()}
          className="rounded-md px-2 py-1 text-xs font-medium text-brand-700 hover:bg-brand-50"
        >
          ⚙ Cài đặt
        </button>
      </footer>
    </main>
  );
}

export default App;
