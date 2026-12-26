import { trackError } from './analytics.js';
import logger from './logger.js';

const isExtensionLike = (text) => {
  const value = String(text || '');
  return (
    value.includes('chrome-extension://') ||
    value.includes('moz-extension://') ||
    value.includes('safari-extension://') ||
    value.includes('extension://')
  );
};

const isExtensionErrorEvent = (event) => {
  const filename = String(event?.filename || '');
  const stack = String(event?.error?.stack || '');
  return (
    isExtensionLike(filename) ||
    isExtensionLike(stack) ||
    filename.includes('content.js')
  );
};

const isExtensionRejection = (event) => {
  const stack = String(event?.reason?.stack || '');
  const message = String(event?.reason?.message || '');
  return isExtensionLike(stack) || isExtensionLike(message);
};

// デバッグ表示（?debug=1）のときだけ、エラーの内容を画面の下に重ねて出す（画面が真っ白でも手がかりが残るように）。
// 文面の組み立ても失敗し得るので、関数で受け取って try の中で組み立てる
const appendDebugOverlay = (buildMessage) => {
  try {
    if (typeof window !== 'undefined' && window.DEBUG_LOGS) {
      const id = 'debug-error-overlay';
      let box = document.getElementById(id);
      if (!box) {
        box = document.createElement('pre');
        box.id = id;
        box.style.cssText = 'position:fixed;bottom:0;left:0;right:0;max-height:40vh;overflow:auto;background:#111;color:#f66;padding:8px;margin:0;z-index:99999;font-size:12px;white-space:pre-wrap;';
        document.body.appendChild(box);
      }
      const msg = buildMessage();
      box.textContent += `\n${msg}`;
    }
  } catch {}
};

/**
 * ブラウザ拡張機能が起こす無害なエラーを抑え、それ以外のエラーの件数をアクセス解析へ送る。
 */
export const installGlobalErrorHandlers = () => {
  window.addEventListener('error', (event) => {
    const errorMessage = event.error?.message || '';
    const isExtension = isExtensionErrorEvent(event);

    // Suppress removeChild errors
    if (isExtension && errorMessage.includes('removeChild') && errorMessage.includes('not a child of this node')) {
      logger.debug('Suppressed removeChild error (harmless):', errorMessage);
      event.preventDefault();
      return false;
    }

    // Suppress browser extension errors (Weblio, etc.)
    if (isExtension && errorMessage.includes('startContainer')) {
      logger.debug('Suppressed browser extension error (harmless):', errorMessage);
      event.preventDefault();
      return false;
    }

    // 拡張機能以外のエラーは件数をアクセス解析へ送る（利用者の画面で起きた不具合に気づくため）
    if (!isExtension) {
      trackError({ kind: 'js_error', error: event.error, message: errorMessage || event.message });
    }

    appendDebugOverlay(
      () => `[error] ${errorMessage || event.message || 'unknown error'}\n` + (event.error?.stack || ''),
    );
  });

  // Also handle unhandled promise rejections
  window.addEventListener('unhandledrejection', (event) => {
    const reasonMessage = event.reason?.message || '';
    const isExtension = isExtensionRejection(event);

    if (isExtension && reasonMessage.includes('removeChild') && reasonMessage.includes('not a child of this node')) {
      logger.debug('Suppressed removeChild promise rejection (harmless):', reasonMessage);
      event.preventDefault();
      return false;
    }

    // Suppress extension-related promise rejections
    if (isExtension && reasonMessage.includes('startContainer')) {
      logger.debug('Suppressed extension promise rejection (harmless):', reasonMessage);
      event.preventDefault();
      return false;
    }

    if (!isExtension) {
      trackError({ kind: 'unhandled_rejection', error: event.reason, message: reasonMessage });
    }

    appendDebugOverlay(
      () => `[unhandledrejection] ${reasonMessage || String(event.reason)}\n` + (event.reason?.stack || ''),
    );
  });
};
