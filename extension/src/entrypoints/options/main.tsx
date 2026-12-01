import React from 'react';
import ReactDOM from 'react-dom/client';

import '@/assets/styles/tailwind.css';

import App from './App.tsx';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('[MangaLens] Không tìm thấy #root trong options/index.html');
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
