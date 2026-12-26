import logger from './utils/logger';
import { recoverFromChunkLoadError } from './utils/chunkRecovery';
import { trackError } from './utils/analytics';
import {
  isDuplicateNavigationClick,
  isPrimaryNavigationClick,
  shouldUseDocumentNavigation,
} from './utils/documentNavigation';
import { installGlobalErrorHandlers } from './utils/globalErrorHandlers';
import { capturePrerenderedSnapshot } from './utils/prerenderedSnapshot';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import PageViewTracker from './components/PageViewTracker';
import './index.css';

// A long-lived tab may still reference hashed chunks removed by a newer Pages
// deployment. Vite emits this event before rethrowing the failed import, so
// recover immediately instead of showing retries that reuse the stale URL.
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    trackError({ kind: 'chunk_load', error: event?.payload, message: event?.payload?.message });
    recoverFromChunkLoadError({ event });
  });
}

// Enable debug logs via query param (?debug=1) in production
try {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search || '');
    if (params.has('debug')) {
      window.DEBUG_LOGS = true;
    }
  }
} catch (_) {
  // ignore
}

// Silence verbose logs in production while keeping errors/warnings
if (import.meta && import.meta.env && import.meta.env.PROD && typeof window !== 'undefined' && !window.DEBUG_LOGS) {
  try {
    const noop = () => {};
    console.log = noop;
    console.debug = noop;
    console.info = noop;
  } catch (_) {
    // Ignore if console is not writable
  }
}

installGlobalErrorHandlers();

if (typeof document !== 'undefined') {
  document.addEventListener(
    'click',
    (event) => {
      if (!isPrimaryNavigationClick(event)) return;
      const anchor = event.target?.closest?.('a[href]');
      if (!anchor) return;
      if (isDuplicateNavigationClick(anchor)) {
        event.preventDefault();
        return;
      }
      if (!shouldUseDocumentNavigation(anchor)) return;
      event.preventDefault();
      window.location.assign(anchor.href);
    },
    true,
  );
}

// オフライン再訪向けのService Worker登録（本番のみ）。
// network-first戦略なのでオンライン時の鮮度には影響しない。
if (
  import.meta.env.PROD &&
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register(`${import.meta.env.BASE_URL}sw.js`)
      .catch((error) => {
        logger.debug('Service Worker registration skipped:', error);
      });
  });
}

const rootElement = document.getElementById('root');
const profile = capturePrerenderedSnapshot(rootElement, window.location.pathname);
const onProfileHydrated = profile
  ? () => rootElement.setAttribute('data-profile-hydrated', '')
  : undefined;
const app = (
  <BrowserRouter basename={import.meta.env.BASE_URL}>
    <PageViewTracker />
    <App onProfileHydrated={onProfileHydrated} />
  </BrowserRouter>
);

if (profile) {
  ReactDOM.hydrateRoot(rootElement, app);
} else {
  ReactDOM.createRoot(rootElement).render(app);
}
