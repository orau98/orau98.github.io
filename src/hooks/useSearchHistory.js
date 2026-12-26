import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

const SEARCH_HISTORY_KEY = 'ihpe-search-history';
const SEARCH_HISTORY_CHANGE_EVENT = 'ihpe-search-history-change';
const MAX_HISTORY_ITEMS = 5;
const getHistoryStorageKey = (scope = 'default') =>
  `${SEARCH_HISTORY_KEY}:${scope || 'default'}`;

/**
 * 検索窓の「最近の検索」。scope（昆虫／植物）ごとに最大5件を localStorage に残し、
 * 同じ画面の2つの検索窓（ヒーローと固定ヘッダー）や、別のブラウザタブとも内容をそろえる。
 */
export default function useSearchHistory(scope = 'default') {
  const [history, setHistory] = useState([]);
  const historyRef = useRef([]);
  const storageKey = useMemo(() => getHistoryStorageKey(scope), [scope]);

  const acceptHistory = useCallback((items) => {
    historyRef.current = items;
    setHistory(items);
  }, []);

  useEffect(() => {
    // Both the hero and sticky inputs use this scope in the same document.
    const readHistory = () => {
      let items = [];
      try {
        const saved = localStorage.getItem(storageKey) ??
          (scope === 'default' ? localStorage.getItem(SEARCH_HISTORY_KEY) : null);
        const parsed = saved ? JSON.parse(saved) : [];
        if (Array.isArray(parsed)) items = parsed.filter((x) => typeof x === 'string');
      } catch {}
      // An empty or corrupt scope must not retain the previous scope's items.
      acceptHistory(items);
    };
    const syncLocal = (event) => {
      if (event.detail?.key === storageKey && Array.isArray(event.detail.items)) {
        acceptHistory(event.detail.items.filter((item) => typeof item === 'string'));
      }
    };
    const syncStorage = (event) => {
      if (event.key === storageKey || event.key === null ||
          (scope === 'default' && event.key === SEARCH_HISTORY_KEY)) readHistory();
    };
    readHistory();
    window.addEventListener(SEARCH_HISTORY_CHANGE_EVENT, syncLocal);
    window.addEventListener('storage', syncStorage);
    return () => {
      window.removeEventListener(SEARCH_HISTORY_CHANGE_EVENT, syncLocal);
      window.removeEventListener('storage', syncStorage);
    };
  }, [scope, storageKey, acceptHistory]);

  const commitHistory = useCallback((updated, clear = false) => {
    acceptHistory(updated);
    try {
      if (clear) {
        localStorage.removeItem(storageKey);
        if (scope === 'default') localStorage.removeItem(SEARCH_HISTORY_KEY);
      } else {
        localStorage.setItem(storageKey, JSON.stringify(updated));
      }
    } catch {}
    window.dispatchEvent(new CustomEvent(SEARCH_HISTORY_CHANGE_EVENT, {
      detail: { key: storageKey, items: updated },
    }));
  }, [scope, storageKey, acceptHistory]);

  const addToHistory = useCallback((term) => {
    if (!term || term.trim().length < 2) return;
    const trimmed = term.trim();
    const filtered = historyRef.current.filter((item) => item !== trimmed);
    commitHistory([trimmed, ...filtered].slice(0, MAX_HISTORY_ITEMS));
  }, [commitHistory]);

  const removeFromHistory = useCallback((term) => {
    commitHistory(historyRef.current.filter((item) => item !== term));
  }, [commitHistory]);

  const clearHistory = useCallback(() => commitHistory([], true), [commitHistory]);

  return { history, addToHistory, removeFromHistory, clearHistory };
}
