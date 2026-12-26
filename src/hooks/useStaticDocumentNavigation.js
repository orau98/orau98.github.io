import { useEffect, useState } from 'react';
import { isStaticDocumentPath } from '../utils/staticDocumentPaths';

// 静的パス強制遷移のループ検知窓。この時間内に同じURLで再びSPAが起動したら
// 「サーバーが静的ファイルではなくSPAシェルを返している」と判断する
const STATIC_DOC_NAV_LOOP_WINDOW_MS = 10000;

/**
 * 静的ドキュメントのURL(/meta/等)でSPAが起動してしまったとき、サーバー上の静的ページを開き直す。
 * 開き直す場合は true を返すので、呼び出し側は画面の代わりに案内を出す。
 */
export default function useStaticDocumentNavigation(location) {
  // 静的ドキュメントパス(/meta/等)のセーフティネット(location.replace)が
  // 無限フルリロードに陥らないためのガード:
  // - __IS_SPA_404__: サーバーが404フォールバックとしてSPAを配信した
  //   (=その静的ファイルは存在しない)。再遷移しても同じ404が返るだけ
  // - sessionStorageスタンプ: 直近に同じURLへ強制遷移したのに再びSPAが
  //   起動した(=devサーバー等がSPAシェルで応答する環境)。この場合も再遷移は
  //   ループにしかならないので、SPA側のNotFoundにフォールバックする
  const [staticDocNavBlocked] = useState(() => {
    if (typeof window === 'undefined') return false;
    if (window.__IS_SPA_404__ === true) return true;
    try {
      const stamp = Number(
        sessionStorage.getItem(`static-doc-nav:${window.location.pathname}`) || 0,
      );
      return Date.now() - stamp < STATIC_DOC_NAV_LOOP_WINDOW_MS;
    } catch {
      return false;
    }
  });
  const shouldForceDocumentNavigation =
    isStaticDocumentPath(location.pathname) && !staticDocNavBlocked;

  useEffect(() => {
    if (!shouldForceDocumentNavigation || typeof window === 'undefined') return undefined;
    const target = `${window.location.pathname}${window.location.search}${window.location.hash}`;
    const timerId = window.setTimeout(() => {
      try {
        // ループ検知用スタンプ: 遷移後に再びSPAが起動したらループと判定する
        sessionStorage.setItem(
          `static-doc-nav:${window.location.pathname}`,
          String(Date.now()),
        );
      } catch {}
      window.location.replace(target);
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [
    shouldForceDocumentNavigation,
    location.hash,
    location.pathname,
    location.search,
  ]);

  return shouldForceDocumentNavigation;
}
