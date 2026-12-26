import { useEffect, useRef } from "react";
import { isKnownDetailPath } from "../utils/siteTaxonomy";

const SCROLL_RESTORE_KEY = "explorerScrollRestore";

const safeSessionGet = (key) => {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
};

const safeSessionSet = (key, value) => {
  try {
    sessionStorage.setItem(key, value);
  } catch {}
};

const safeSessionRemove = (key) => {
  try {
    sessionStorage.removeItem(key);
  } catch {}
};

/** 一覧を離れる直前の位置を残す（リンク以外の方法で詳細ページへ移る前に呼ぶ） */
export const saveExplorerScrollRestore = (payload) =>
  safeSessionSet(SCROLL_RESTORE_KEY, JSON.stringify(payload));

/**
 * 一覧から詳細ページへ移るときの位置を覚えておき、戻ってきたら同じ位置へ戻す。
 * 戻ってきたかどうかは、位置を残したときの URL と今の URL が同じかで決める。
 * そのため、URL を書き換える処理（?tab= の書き足しなど）より前に呼ぶこと。
 */
export default function useExplorerScrollRestore(activeTab) {
  const didRestoreScrollRef = useRef(false);

  // 一覧を表示している間は、ブラウザのスクロールアンカー（内容の高さが変わっても見ていた要素の
  // 位置を保つ機能）を止める。詳細から戻ったとき、位置を戻した直後に骨組み→カード、写真の
  // 読み込み表示への切り替えで高さが変わり、アンカーに引っ張られて先頭付近や下の方へ飛んでいた
  // （分類チップで絞った一覧で 943px → 125px、検索結果で 1078px → 2308px）。位置は下の復元処理が戻す
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const root = document.documentElement;
    const previous = root.style.overflowAnchor;
    root.style.overflowAnchor = 'none';
    return () => {
      root.style.overflowAnchor = previous;
    };
  }, []);

  // 詳細ページへのリンクが押されたら、移る前の位置を残す
  useEffect(() => {
    const handleClick = (e) => {
      const target = e.target.closest("a");
      if (!target) return;
      if (e.defaultPrevented) return;
      if (e.button !== 0) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (target.target === "_blank") return;
      if (target.hasAttribute("download")) return;

      let url;
      try {
        url = new URL(target.href, window.location.origin);
      } catch {
        return;
      }
      if (url.origin !== window.location.origin) return;
      if (!isKnownDetailPath(url.pathname)) return;

      saveExplorerScrollRestore({
        y: window.scrollY,
        tab: activeTab,
        from: window.location.pathname + window.location.search,
        to: url.pathname + url.search,
        ts: Date.now(),
      });
    };

    document.addEventListener("click", handleClick, true);

    return () => {
      document.removeEventListener("click", handleClick, true);
    };
  }, [activeTab]);

  // Restore scroll position when returning to the page (retry until layout is ready)
  useEffect(() => {
    if (didRestoreScrollRef.current) return;

    let timeoutId = null;
    let cancelled = false;
    const schedule = (fn, delay) => {
      if (cancelled) return;
      if (timeoutId) clearTimeout(timeoutId);
      timeoutId = setTimeout(fn, delay);
    };

    let saved = null;
    const raw = safeSessionGet(SCROLL_RESTORE_KEY);
    if (raw) {
      try {
        saved = JSON.parse(raw);
      } catch {
        saved = null;
      }
    } else {
      // Backward-compat fallback
      const legacy = safeSessionGet("insectExplorerScrollPosition");
      if (legacy) saved = { y: parseInt(legacy, 10), legacy: true };
    }

    const currentPath = window.location.pathname + window.location.search;
    if (saved?.from && saved.from !== currentPath) {
      safeSessionRemove(SCROLL_RESTORE_KEY);
      safeSessionRemove("insectExplorerScrollPosition");
      return;
    }

    const y = Number(saved?.y);
    if (!Number.isFinite(y)) {
      safeSessionRemove(SCROLL_RESTORE_KEY);
      safeSessionRemove("insectExplorerScrollPosition");
      return;
    }

    const startedAt = Date.now();
    const maxWaitMs = 4000;

    const finish = () => {
      didRestoreScrollRef.current = true;
      safeSessionRemove(SCROLL_RESTORE_KEY);
      safeSessionRemove("insectExplorerScrollPosition");
      removeUserScrollListeners();
    };

    // ユーザーが自分でスクロールし始めたら復元で奪い合わない
    const onUserScroll = () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
      finish();
    };
    const removeUserScrollListeners = () => {
      window.removeEventListener("wheel", onUserScroll);
      window.removeEventListener("touchmove", onUserScroll);
    };
    window.addEventListener("wheel", onUserScroll, { passive: true });
    window.addEventListener("touchmove", onUserScroll, { passive: true });

    const tryRestore = () => {
      if (cancelled) return;
      const resultsEl = document.getElementById("explorer-results");
      const maxScroll =
        Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
      const targetY = Math.min(y, maxScroll);

      if (resultsEl) {
        window.scrollTo(0, targetY);
      }

      // 注意: 「クランプ後のtargetYに到達した」だけで完了にしない。
      // カード・ページネーションの描画途中はページがまだ低く、そこで
      // 打ち切ると本来の位置より手前で復元が終わってしまう。
      // 保存した本来のyに到達するまで(またはタイムアウトまで)待つ
      const reachedSavedY = resultsEl && Math.abs(window.scrollY - y) < 2;
      if (reachedSavedY || Date.now() - startedAt > maxWaitMs) {
        finish();
        return;
      }

      schedule(tryRestore, 60);
    };

    schedule(tryRestore, 0);
    return () => {
      cancelled = true;
      if (timeoutId) clearTimeout(timeoutId);
      removeUserScrollListeners();
    };
  }, [activeTab]);
}
