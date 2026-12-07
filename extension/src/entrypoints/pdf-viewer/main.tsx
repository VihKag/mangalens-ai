/**
 * Trình xem PDF của MangaLens (2026-12-03) — trang của extension, mở bằng:
 *   - kích hoạt MangaLens trên tab PDF (background/pdf.ts chuyển tab sang đây), hoặc
 *   - nút "📄 Mở file PDF" ở popup, rồi chọn / kéo thả file.
 * Panel MangaLens là ĐÚNG ContentApp của content script, gắn trong Shadow DOM như trên web;
 * khác duy nhất: bg:captureRegions cắt thẳng từ ảnh trang PDF (viewportCapture.ts).
 */
import React from 'react';
import ReactDOM from 'react-dom/client';
import { browser } from 'wxt/browser';

// Hai lần: bản thường cho trang (thanh công cụ + các @property của Tailwind phải ở document),
// bản ?inline nhét vào shadow root của panel (giống content script).
import '@/assets/styles/content-ui.css';
import contentUiCss from '@/assets/styles/content-ui.css?inline';
import { overrideBackgroundHandler, registerHandlers } from '@/messaging/core';
import { panelMinimizedItem } from '@/storage/settings';

import { ContentApp } from '../content/ContentApp';
import { CONTENT_UI_TAG } from '../content/constants';
import { captureFromPageImages } from './viewportCapture';
import { ViewerApp } from './ViewerApp';

overrideBackgroundHandler('bg:captureRegions', captureFromPageImages);

const host = document.createElement(CONTENT_UI_TAG);
document.body.append(host);
const shadow = host.attachShadow({ mode: 'open' });
const style = document.createElement('style');
style.textContent = contentUiCss;
shadow.append(style);

let panel: { root: ReactDOM.Root; container: HTMLDivElement } | null = null;

function showPanel(): void {
  if (panel !== null) {
    void panelMinimizedItem.setValue(false); // panel đang thu nhỏ → mở rộng
    return;
  }
  const container = document.createElement('div');
  shadow.append(container);
  const root = ReactDOM.createRoot(container);
  root.render(<ContentApp onClose={hidePanel} />);
  panel = { root, container };
}

function hidePanel(): void {
  if (panel === null) return;
  panel.root.unmount();
  panel.container.remove();
  panel = null;
}

// Alt+Shift+L / bấm icon trên tab này → background báo mở lại panel (background/activateTab.ts).
void browser.tabs.getCurrent().then((tab) => {
  registerHandlers({
    'content:showViewerPanel': ({ tabId }) => {
      if (tab?.id === tabId) showPanel();
      return undefined;
    },
  });
});

const rootElement = document.getElementById('root');
if (!rootElement) throw new Error('[MangaLens] Không tìm thấy #root trong pdf-viewer/index.html');
ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <ViewerApp onShowPanel={showPanel} />
  </React.StrictMode>,
);
showPanel();
