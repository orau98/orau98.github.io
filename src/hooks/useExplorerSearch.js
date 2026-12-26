import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { trackCrossSearch, trackDetailSelection, trackSearch } from "../utils/analytics";
import { buildExplorerSearchParams } from "../utils/explorerQueryParams";
import { buildExplorerDetailContext } from "../utils/navState";
import { isExplorerRoutePath } from "../utils/siteTaxonomy";
import useDebounce from "./useDebounce";
import useExplorerScrollRestore, { saveExplorerScrollRestore } from "./useExplorerScrollRestore";

const normalizeTab = (value, fallback) => {
  if (value === "plants" || value === "insects") return value;
  return fallback;
};

/**
 * 一覧画面の「どのタブで何を検索しているか」を持ち、URL の ?tab= と ?q= にそろえる。
 * 検索語はタブごとに覚える。入力中は少し待ってから今の履歴を書き換え、
 * 検索の確定とタブの切り替えは履歴に積む（戻るで1つ前の一覧に戻れるように）。
 * 詳細ページから戻ったときのスクロール位置も、URL を書き換える順番に関わるのでここで戻す。
 */
export default function useExplorerSearch(initialTab) {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const getCurrentParams = useCallback(() => {
    try {
      if (typeof window !== "undefined" && window.location?.search != null) {
        return new URLSearchParams(window.location.search);
      }
    } catch {}
    return new URLSearchParams(searchParams);
  }, [searchParams]);
  const initialTabFromParams = normalizeTab(searchParams.get("tab"), initialTab);
  const initialQuery = searchParams.get("q") || "";
  const [activeTab, setActiveTab] = useState(() => initialTabFromParams);
  const [searchByTab, setSearchByTab] = useState(() => ({
    insects: initialTabFromParams === "insects" ? initialQuery : "",
    plants: initialTabFromParams === "plants" ? initialQuery : "",
  }));
  const activeSearchTerm = searchByTab[activeTab] || "";
  // サジェスト計算は毎打鍵ではなくdebounce後に行う（IME入力中のカクつき防止）
  const debouncedSuggestionTerm = useDebounce(activeSearchTerm, 150);
  const searchTimeoutRef = useRef(null);

  // Sync search term with URL (active tab only)
  useEffect(() => {
    const tabParam = normalizeTab(searchParams.get("tab"), activeTab);
    const q = searchParams.get("q") || "";
    setSearchByTab((prev) => {
      if ((prev[tabParam] || "") === q) return prev;
      return { ...prev, [tabParam]: q };
    });
  }, [searchParams, activeTab]);

  const handleGlobalSearch = (e) => {
    const val = e.target.value;
    setSearchByTab((prev) => ({ ...prev, [activeTab]: val }));

    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }

    searchTimeoutRef.current = setTimeout(() => {
      // 入力から300ms以内に候補クリック等で別ページへ遷移した場合、
      // このタイマーが遅れて発火すると詳細ページのURLをreplaceで上書きして
      // 一覧へ引き戻してしまう。Explorerルートを離れていたら何もしない
      if (
        typeof window !== "undefined" &&
        !isExplorerRoutePath(window.location.pathname)
      ) {
        return;
      }
      const newParams = buildExplorerSearchParams(getCurrentParams(), activeTab, val);
      setSearchParams(newParams, { replace: true });
    }, 300);
  };

  const commitSearchValue = useCallback((value, { source = "submit" } = {}) => {
    const nextValue = String(value || "");
    setSearchByTab((prev) => ({ ...prev, [activeTab]: nextValue }));
    trackSearch({ query: nextValue, scope: activeTab, source });
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    const current = getCurrentParams();
    const newParams = buildExplorerSearchParams(current, activeTab, nextValue);
    // 明示的な検索確定は履歴に残し、戻るで1つ前の状態に戻れるようにする。
    // ただしデバウンスのreplace反映後などURLが既に同一の場合は、重複エントリを
    // 積むと「戻る」1回が無反応になるためスキップする
    if (newParams.toString() === current.toString()) return;
    setSearchParams(newParams);
  }, [activeTab, getCurrentParams, setSearchParams]);

  const setActiveTabWithUrl = (tab) => {
    setActiveTab(tab);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    const current = getCurrentParams();
    const nextSearch = (searchByTab[tab] || "").trim();
    const newParams = buildExplorerSearchParams(current, tab, nextSearch);
    // タブ切替は履歴に残す（戻るでタブごと離脱しないように）。
    // 既に同じURLなら重複pushしない（同じタブの再クリック等）
    if (newParams.toString() === current.toString()) return;
    setSearchParams(newParams);
  };

  // 逆引き動線: 現在の検索語を保持したまま反対のタブ（昆虫⇄植物）へ切り替える
  const crossSearchOtherTab = useCallback(() => {
    const term = (searchByTab[activeTab] || "").trim();
    const otherTab = activeTab === "insects" ? "plants" : "insects";
    trackCrossSearch({
      query: term,
      fromScope: activeTab,
      toScope: otherTab,
    });
    setSearchByTab((prev) => ({ ...prev, [otherTab]: term }));
    setActiveTab(otherTab);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    const newParams = buildExplorerSearchParams(getCurrentParams(), otherTab, term);
    setSearchParams(newParams);
    const resultsEl = typeof document !== "undefined" && document.getElementById("explorer-results");
    if (resultsEl) resultsEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [activeTab, searchByTab, setActiveTab, getCurrentParams, setSearchParams]);

  // Cleanup timeout
  useEffect(() => {
    return () => {
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
      }
    };
  }, []);

  // 下の ?tab= の書き足しより前に置く。書き足した後の URL で比べると、リンクから新しく開いた
  // 一覧（/）まで「/?tab=insects に戻ってきた」と見なし、前に見ていた位置へ飛んでしまう
  useExplorerScrollRestore(activeTab);

  // Initialize tab from URL, fallback to current tab (or prop) when absent
  useEffect(() => {
    const tabParam = searchParams.get("tab");
    const normalizedTab = normalizeTab(tabParam, "");
    if (normalizedTab) {
      if (normalizedTab !== activeTab) {
        setActiveTab(normalizedTab);
      }
      return;
    }
    // Ensure URL reflects current tab so戻る/共有で維持される
    const fallbackTab = normalizeTab(activeTab, "") || normalizeTab(initialTab, "") || "insects";
    const initSearch = (searchByTab[fallbackTab] || "").trim();
    const newParams = buildExplorerSearchParams(searchParams, fallbackTab, initSearch);
    setSearchParams(newParams, { replace: true });
    if (fallbackTab !== activeTab) {
      setActiveTab(fallbackTab);
    }
  }, [searchParams, initialTab, setSearchParams, activeTab, searchByTab]);

  const handleSelectSuggestion = (selection) => {
    // 特定の種・植物の候補（detailPath あり）は詳細ページへ直接遷移。
    // 「科で検索」などの集合候補は従来どおり検索を確定して一覧を絞り込む。
    if (selection && typeof selection === "object" && selection.detailPath) {
      trackDetailSelection({
        path: selection.detailPath,
        contentType: selection.type || activeTab,
        source: "search_suggestion",
      });
      // 遷移後に検索デバウンスが発火して一覧へ引き戻さないよう先にクリアする
      if (searchTimeoutRef.current) {
        clearTimeout(searchTimeoutRef.current);
        searchTimeoutRef.current = null;
      }

      // 入力から300ms以内に候補を選んだ場合も、入力中の検索語を一覧URLへ反映する。
      // 現在の履歴エントリをreplaceしてから詳細をpushするため、ブラウザの戻る操作と
      // 詳細内の「一覧に戻る」のどちらでも同じ検索・フィルター状態へ復帰できる。
      const detailContext = buildExplorerDetailContext({
        pathname: location.pathname,
        searchParams: getCurrentParams(),
        activeTab,
        searchTerm: searchByTab[activeTab] || "",
        targetPath: selection.detailPath,
        scrollY: typeof window !== "undefined" ? window.scrollY : 0,
        timestamp: Date.now(),
      });
      saveExplorerScrollRestore(detailContext.scrollRestore);
      navigate(detailContext.returnPath, { replace: true });
      navigate(selection.detailPath, {
        state: detailContext.navigationState,
      });
      return;
    }
    const value =
      selection && typeof selection === "object"
        ? selection.value || selection.name || ""
        : selection;
    commitSearchValue(value, { source: "suggestion" });
  };

  return {
    activeTab,
    activeSearchTerm,
    debouncedSuggestionTerm,
    handleGlobalSearch,
    commitSearchValue,
    setActiveTabWithUrl,
    crossSearchOtherTab,
    handleSelectSuggestion,
  };
}
