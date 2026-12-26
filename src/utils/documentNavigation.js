// リンクのクリックを React Router に任せるか、取り消すか、ページごと開くかの判定。
// main.jsx のクリックハンドラと、フッターの静的ページへのリンクが使う。
import { isStaticDocumentPath } from './staticDocumentPaths.js';

export const isPrimaryNavigationClick = (event) =>
  !!event &&
  !event.defaultPrevented &&
  event.button === 0 &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.shiftKey &&
  !event.altKey;

// 同じタブで開くサイト内リンクの行き先。別タブ・ダウンロード・外部サイトへのリンクは null
const resolveSameTabInternalUrl = (anchor) => {
  if (typeof window === 'undefined' || !anchor?.href) return null;
  if (anchor.target && anchor.target !== '_self') return null;
  if (anchor.hasAttribute('download')) return null;
  let targetUrl;
  try {
    targetUrl = new URL(anchor.href, window.location.href);
  } catch {
    return null;
  }
  return targetUrl.origin === window.location.origin ? targetUrl : null;
};

// 同一URLへの再クリック（lazyチャンク読込中のダブルクリック等）を無効化する。
// React RouterのLinkはpushStateを同期実行するため、2回目のクリック時点で
// window.location は既に遷移先と一致している。そのままRouterに渡すと同じ
// 詳細ページが履歴に二重pushされ、戻る1回で一覧に戻れなくなる。
// preventDefaultはRouterのナビゲーションだけを抑止し、要素自身のonClick
// ハンドラ（スキップリンクのスクロール等）はそのまま実行される。
export const isDuplicateNavigationClick = (anchor) => {
  const targetUrl = resolveSameTabInternalUrl(anchor);
  if (!targetUrl) return false;
  return (
    targetUrl.pathname === window.location.pathname &&
    targetUrl.search === window.location.search &&
    targetUrl.hash === window.location.hash
  );
};

// 静的HTML（/meta/ 等）へのリンクだけドキュメント遷移させる。
// SPAルート同士の遷移はReact Routerに任せる（フルリロードさせない）。
export const shouldUseDocumentNavigation = (anchor) => {
  const targetUrl = resolveSameTabInternalUrl(anchor);
  if (!targetUrl) return false;
  if (!isStaticDocumentPath(targetUrl.pathname)) return false;
  return targetUrl.href !== window.location.href;
};
