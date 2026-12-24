const STATIC_STYLESHEET_SELECTOR = 'link[rel="stylesheet"][href*="meta-styles.css"]';

// 写しを使ってよいかの判定用にパスをそろえる（%エンコード・末尾スラッシュの違いは同じページ）
export const normalizeSnapshotPath = (pathname = '') => {
  let value = String(pathname || '').split(/[?#]/, 1)[0] || '/';
  try {
    value = decodeURIComponent(value);
  } catch {
    // 不正な%エンコードはそのまま比べる
  }
  return value.replace(/\/+$/, '') || '/';
};

// 静的メタページ用の枠がアプリへ持ち込まれると、枠だけが先に広告を受け取り消えてしまう。
export const stripPrerenderedAds = (html = '') => String(html || '')
  .replace(/<aside\b[^>]*\bclass="[^"]*\bmanual-ad-slot\b[^"]*"[^>]*>[\s\S]*?<\/aside>/gi, '');

let snapshot = null;
const listeners = new Set();

// 静的ページ用のスタイルシートを外す（写しを片付けるときにも外す）
export const removeStaticStylesheet = () => {
  if (typeof document === 'undefined' || typeof document.querySelectorAll !== 'function') return;
  try {
    document.querySelectorAll(STATIC_STYLESHEET_SELECTOR).forEach((node) => node.remove());
  } catch {
    // スタイルシートを外せなくても表示は続ける
  }
};

// Hydration owns the same header and body nodes that the browser has already painted.
// Capture their exact contents once, including the compact CSS class names from the build.
export function capturePrerenderedSnapshot(rootElement, pathname = '') {
  snapshot = null;
  const profile = rootElement?.getAttribute('data-static-profile');
  if (profile === 'insect' || profile === 'plant') {
    const header = rootElement.querySelector('[data-profile-header]');
    const body = rootElement.querySelector('main[data-profile-body] > [data-prerendered-snapshot]');
    if (header?.innerHTML && body?.innerHTML && body.getAttribute('data-prerendered-snapshot') === profile) {
      snapshot = {
        profile,
        path: normalizeSnapshotPath(pathname),
        header: { __html: header.innerHTML },
        markup: { __html: body.innerHTML },
      };
    }
  }
  if (!snapshot) removeStaticStylesheet();
  return snapshot;
}

export const getPrerenderedSnapshot = () => snapshot;

// 表示中のページ向けの写しがあれば返す（アプリ内で別のページへ移った後は使わない）
export const getPrerenderedSnapshotFor = (pathname = '') =>
  (snapshot && normalizeSnapshotPath(pathname) === snapshot.path ? snapshot : null);

// React の useSyncExternalStore 用
export const subscribePrerenderedSnapshot = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

// ページの画面を描いたとき・別のページへ移ったときに、写しと静的ページ用のスタイルシートを片付ける
export const releasePrerenderedSnapshot = () => {
  removeStaticStylesheet();
  if (!snapshot) return;
  snapshot = null;
  listeners.forEach((listener) => listener());
};

// テスト用: 状態を初期化する
export const resetPrerenderedSnapshotForTest = () => {
  snapshot = null;
  listeners.clear();
};
