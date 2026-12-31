import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { DesktopTitleBar } from './components/DesktopTitleBar.tsx';
import { DesktopUpdateBanner } from './components/DesktopUpdateBanner.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { OfflineBanner } from './components/OfflineBanner.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <DesktopTitleBar />
      <DesktopUpdateBanner />
      <OfflineBanner />
      <App />
    </ErrorBoundary>
  </StrictMode>
);

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
