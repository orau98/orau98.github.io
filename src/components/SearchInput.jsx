import React, { useEffect, useId, useMemo, useRef, useState, useCallback, useLayoutEffect } from 'react';
import { getSearchTypeLabel } from '../utils/siteTaxonomy';
import { isEnglishLocale } from '../utils/locale';
import { formatInsectScientificNameReact, formatPlantScientificNameReact, formatScientificNameReact } from '../utils/scientificNameFormatter.jsx';
import useSearchHistory from '../hooks/useSearchHistory';
import SuggestionThumbnail from './SuggestionThumbnail';
import { areSuggestionsCurrent, canSelectSuggestion } from '../utils/suggestionFreshness';

const assignRef = (ref, value) => {
  if (!ref) return;
  if (typeof ref === 'function') {
    ref(value);
    return;
  }
  ref.current = value;
};

// 画面の幅がスマートフォン向け（640px 未満）かどうか
const useIsMobile = () => {
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const checkMobile = () => setIsMobile(window.innerWidth < 640);
    checkMobile();
    window.addEventListener('resize', checkMobile, { passive: true });
    return () => window.removeEventListener('resize', checkMobile);
  }, []);

  return isMobile;
};

const getSuggestionBadgeClass = (type) => {
  switch (type) {
    case 'plant':
      return 'bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300';
    case 'butterfly':
      return 'bg-orange-100 dark:bg-orange-900/50 text-orange-700 dark:text-orange-300';
    case 'beetle':
      return 'bg-amber-100 dark:bg-amber-900/50 text-amber-700 dark:text-amber-300';
    case 'longhornbeetle':
      return 'bg-teal-100 dark:bg-teal-900/50 text-teal-700 dark:text-teal-300';
    case 'barkbeetle':
      return 'bg-stone-100 dark:bg-stone-800 text-stone-700 dark:text-stone-200';
    case 'leafbeetle':
      return 'bg-lime-100 dark:bg-lime-900/50 text-lime-700 dark:text-lime-300';
    case 'aphid':
      return 'bg-rose-100 dark:bg-rose-900/50 text-rose-700 dark:text-rose-300';
    default:
      return 'bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300';
  }
};

const renderSuggestionScientificText = (text, isScientific, type) => {
  if (!text) return null;
  if (!isScientific) return text;
  return type === 'plant' ? formatPlantScientificNameReact(text) : type ? formatInsectScientificNameReact(text) : formatScientificNameReact(text);
};

const SearchInput = React.forwardRef(({
  value,
  onChange,
  placeholder,
  suggestions = [],
  suggestionQuery,
  onSelectSuggestion,
  onSubmit,
  ariaLabel,
  historyScope = 'default',
  locale = 'ja',
  compact = false,
}, forwardedRef) => {
  const isEnglish = isEnglishLocale(locale);
  const labels = useMemo(
    () => ({
      search: isEnglish ? 'Search' : '検索',
      clearInput: isEnglish ? 'Clear search input' : '検索入力をクリア',
      recentSearches: isEnglish ? 'Recent searches' : '最近の検索',
      clearHistory: isEnglish ? 'Clear history' : '履歴をクリア',
      removeHistory: (term) =>
        isEnglish ? `Remove "${term}" from search history` : `「${term}」を履歴から削除`,
      noResults: isEnglish ? 'No matching suggestions' : '一致する候補がありません',
    }),
    [isEnglish],
  );
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  // IME composition状態を追跡（日本語入力の文字重複を防ぐ）
  const [localValue, setLocalValue] = useState(value);
  const [isComposing, setIsComposing] = useState(false);
  const isComposingRef = useRef(false);
  const inputRef = useRef(null);
  const listboxId = useId();
  const blurTimeoutRef = useRef(null);
  // 候補の強調がキーボード（↑↓）で選ばれたものか。マウスを候補の上に置いたまま入力して
  // Enter を押したときに、意図しない候補のページへ移らないよう、Enter はキーボードで選んだ候補だけに使う
  const activeByKeyboardRef = useRef(false);
  const [activeContext, setActiveContext] = useState(null);
  const latestContextRef = useRef(null);
  const resetActive = useCallback(() => {
    activeByKeyboardRef.current = false;
    setActiveContext(null);
    setActiveIndex(-1);
  }, []);
  const isMobile = useIsMobile();
  const { history, addToHistory, removeFromHistory, clearHistory } = useSearchHistory(historyScope);
  const setInputRef = useCallback((node) => {
    inputRef.current = node;
    assignRef(forwardedRef, node);
  }, [forwardedRef]);

  // 外部からvalueが変更された場合にローカル値を同期
  useEffect(() => {
    if (!isComposingRef.current) {
      setLocalValue(value);
    }
  }, [value]);

  // モバイルではサジェスト件数を5件に制限
  const maxSuggestions = isMobile ? 5 : 10;
  const suggestionsCurrent = areSuggestionsCurrent({ localValue, value, suggestionQuery, composing: isComposing });
  const suggestionPending = !isComposing && Boolean(localValue.trim()) && !suggestionsCurrent;
  const displayedSuggestions = useMemo(
    () => suggestionsCurrent ? suggestions.slice(0, maxSuggestions) : [],
    [suggestionsCurrent, suggestions, maxSuggestions]
  );

  // History is independent of debounced options; never show it during IME composition.
  const showHistory = !isComposing && localValue === value && !localValue.trim() && history.length > 0;
  const showNoResults = showSuggestions && !showHistory && suggestionsCurrent && displayedSuggestions.length === 0;
  const activeItems = showHistory ? history : displayedSuggestions;
  const activeItemsLength = activeItems.length;
  const expanded = showSuggestions && (displayedSuggestions.length > 0 || showHistory || showNoResults);
  const selectionContext = useMemo(() => ({
    localValue, value, suggestionQuery, historyScope, locale, items: activeItems, history: showHistory,
  }), [localValue, value, suggestionQuery, historyScope, locale, activeItems, showHistory]);
  useLayoutEffect(() => {
    latestContextRef.current = { context: selectionContext, expanded };
  }, [selectionContext, expanded]);
  const currentIndex = activeContext === selectionContext ? activeIndex : -1;
  const setHighlight = (index, keyboard) => {
    setActiveContext(selectionContext);
    activeByKeyboardRef.current = keyboard;
    setActiveIndex(index);
  };
  const activeDescendantId = useMemo(() => {
    if (!expanded || currentIndex < 0 || currentIndex >= activeItemsLength) return undefined;
    return `${listboxId}-option-${currentIndex}`;
  }, [currentIndex, activeItemsLength, expanded, listboxId]);
  const shellClass = compact
    ? expanded
      ? 'rounded-t-xl rounded-b-none border-b-0 shadow-lg'
      : 'rounded-xl hover:shadow-md'
    : expanded
      ? 'rounded-t-xl sm:rounded-t-2xl rounded-b-none border-b-0 shadow-lg'
      : 'rounded-xl sm:rounded-2xl hover:shadow-md';
  const inputClass = compact
    ? 'w-full bg-transparent border-none py-2.5 pl-10 pr-11 text-sm text-slate-800 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:ring-offset-0 dark:text-slate-100 dark:placeholder-slate-400 sm:py-3 sm:pl-11 sm:pr-12'
    : 'w-full bg-transparent border-none py-3 pl-10 pr-11 text-sm text-slate-800 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/40 focus:ring-offset-0 dark:text-slate-100 dark:placeholder-slate-400 sm:py-3.5 sm:pl-11 sm:pr-12 sm:text-base';

  const handleChange = (e) => {
    const newValue = e.target.value;
    // 入力し直したら、キーボードで選んでいた候補は解除する（Enter は入力した語で検索）
    resetActive();
    // ローカル値は常に更新（IME変換中の表示用）
    setLocalValue(newValue);
    setShowSuggestions(true);

    // IME composition中は親コンポーネントに通知しない（重複防止）
    if (!isComposingRef.current) {
      onChange(e);
    }
  };

  // IME composition開始時
  const handleCompositionStart = () => {
    isComposingRef.current = true;
    resetActive();
    setIsComposing(true);
  };

  // IME composition終了時（確定時）
  const handleCompositionEnd = (e) => {
    isComposingRef.current = false;
    setIsComposing(false);
    setLocalValue(e.target.value);
    resetActive();
    // composition終了後に親コンポーネントに最終値を通知
    onChange(e);
  };

  const handleFocus = () => {
    if (blurTimeoutRef.current) {
      clearTimeout(blurTimeoutRef.current);
      blurTimeoutRef.current = null;
    }
    setShowSuggestions(true);
  };

  const handleBlur = (event) => {
    // Tabbing to history controls stays inside this search widget.
    if (event.relatedTarget && event.currentTarget.contains(event.relatedTarget)) return;
    if (blurTimeoutRef.current) clearTimeout(blurTimeoutRef.current);
    blurTimeoutRef.current = setTimeout(() => {
      setShowSuggestions(false);
      resetActive();
    }, 120);
  };

  const handleClearHistory = () => {
    inputRef.current?.focus();
    resetActive();
    clearHistory();
  };

  const handleRemoveHistory = (term) => {
    inputRef.current?.focus();
    resetActive();
    removeFromHistory(term);
  };

  const handleSelect = (suggestion, { fromHistory = false } = {}) => {
    if (isComposingRef.current || latestContextRef.current?.context !== selectionContext || !latestContextRef.current.expanded) return;
    const inputValue = inputRef.current?.value;
    if (fromHistory) {
      if (!showHistory || inputValue !== localValue || inputValue.trim() || !history.includes(suggestion)) return;
    } else if (!canSelectSuggestion({ suggestion, visibleItems: displayedSuggestions, localValue, value, suggestionQuery, composing: isComposingRef.current, inputValue })) return;
    const historyValue =
      typeof suggestion === "object" && suggestion !== null
        ? suggestion.value || suggestion.name || ""
        : suggestion;
    addToHistory(historyValue);
    if (typeof onSelectSuggestion === "function") {
      // Pass the full suggestion object so the parent can route specific
      // species/plants straight to their detail page (vs. taxon filters).
      onSelectSuggestion(suggestion);
    }
    setShowSuggestions(false);
    resetActive();
  };

  const handleClear = () => {
    setLocalValue("");
    if (typeof onChange === "function") {
      onChange({ target: { value: "" } });
    }
    setShowSuggestions(false);
    resetActive();
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    } else {
      inputRef.current?.focus();
    }
  };

  const submitTyped = () => {
    const trimmed = (inputRef.current?.value ?? localValue).trim();
    if (trimmed) {
      addToHistory(trimmed);
      if (typeof onSubmit === "function") onSubmit(trimmed);
    }
    setShowSuggestions(false);
    resetActive();
  };

  const handleKeyDown = (e) => {
    // IMEの確定・候補移動キーは検索サジェスト側で奪わない。
    if (isComposingRef.current || e.isComposing || e.nativeEvent?.isComposing) return;
    if (e.key === "Escape") {
      if (expanded || (showSuggestions && suggestionPending)) {
        e.preventDefault();
        setShowSuggestions(false);
        resetActive();
      } else if (localValue) {
        e.preventDefault();
        handleClear();
      }
      return;
    }

    // New text is searchable immediately, but stale candidate batches are not.
    if (e.key === "Enter" && (expanded || (showSuggestions && suggestionPending))) {
      e.preventDefault();
      if (expanded && activeByKeyboardRef.current && currentIndex >= 0 && currentIndex < activeItemsLength) {
        const selected = activeItems[currentIndex];
        const selectValue = typeof selected === "object" && selected !== null ? selected.value || selected.name || "" : selected;
        if (selectValue) handleSelect(selected, { fromHistory: showHistory });
        return;
      }
      submitTyped();
      return;
    }

    if (!expanded) {
      if (e.key === "ArrowDown" && activeItemsLength > 0) {
        setShowSuggestions(true);
        setHighlight(0, true);
        e.preventDefault();
      }
      return;
    }
    if (activeItemsLength === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((currentIndex + 1) % activeItemsLength, true);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight(currentIndex <= 0 ? activeItemsLength - 1 : currentIndex - 1, true);
    }
  };

  useEffect(() => {
    if (!expanded) resetActive();
  }, [expanded, resetActive]);

  // Keep the keyboard-highlighted suggestion inside its own scrolling panel.
  // scrollIntoView also moves the page, so adjust only the listbox scrollTop.
  useEffect(() => {
    if (!activeByKeyboardRef.current || !activeDescendantId) return;
    const listbox = document.getElementById(listboxId);
    const option = document.getElementById(activeDescendantId);
    if (!listbox || !option || !listbox.contains(option)) return;
    const top = listbox.getBoundingClientRect().top + listbox.clientTop;
    const bottom = top + listbox.clientHeight;
    const rect = option.getBoundingClientRect();
    if (rect.top < top) listbox.scrollTop += Math.floor(rect.top - top);
    else if (rect.bottom > bottom) listbox.scrollTop += Math.ceil(rect.bottom - bottom);
  }, [activeDescendantId, listboxId, displayedSuggestions, showHistory]);

  useEffect(() => {
    return () => {
      if (blurTimeoutRef.current) {
        clearTimeout(blurTimeoutRef.current);
        blurTimeoutRef.current = null;
      }
    };
  }, []);

  return (
    <div className="relative group" onBlur={handleBlur}>
      <div className={`relative z-30 border border-slate-200/60 bg-white/90 shadow-sm backdrop-blur-sm transition-all duration-200 dark:border-slate-600/60 dark:bg-slate-800/90 ${shellClass}`}>
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 sm:pl-4">
          <svg className="h-[18px] w-[18px] text-slate-400 sm:h-5 sm:w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
        <input
          ref={setInputRef}
          type="text"
          placeholder={placeholder}
          value={localValue}
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="none"
          enterKeyHint="search"
          spellCheck={false}
          onChange={handleChange}
          onCompositionStart={handleCompositionStart}
          onCompositionEnd={handleCompositionEnd}
          onFocus={handleFocus}
          onKeyDown={handleKeyDown}
          role="combobox"
          aria-label={ariaLabel || placeholder || labels.search}
          aria-autocomplete="list"
          aria-expanded={expanded}
          aria-busy={showSuggestions && suggestionPending ? true : undefined}
          aria-controls={expanded ? listboxId : undefined}
          aria-activedescendant={activeDescendantId}
          aria-keyshortcuts="/ Control+K Meta+K Escape"
          className={inputClass}
        />
        {localValue && localValue.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="absolute inset-y-0 right-0.5 my-auto flex h-9 w-9 min-h-[42px] min-w-[42px] items-center justify-center rounded-full text-slate-400 transition-colors hover:bg-slate-100/70 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-slate-700/70 dark:hover:text-slate-200 sm:right-1 sm:h-10 sm:w-10 sm:min-h-[44px] sm:min-w-[44px]"
            aria-label={labels.clearInput}
          >
            <svg className="h-[18px] w-[18px] sm:h-5 sm:w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        )}
      </div>
      
      {showSuggestions && (displayedSuggestions.length > 0 || showHistory || showNoResults) && (
        <div
          className="absolute z-20 top-full left-0 right-0 -mt-px"
          onMouseDown={(e) => e.preventDefault()}
        >
          <div className="overflow-hidden rounded-b-xl border border-t-0 border-slate-200/50 bg-white/95 shadow-lg backdrop-blur-xl dark:border-slate-600/50 dark:bg-slate-800/95 sm:rounded-b-2xl">
            {/* 検索履歴表示（入力がない場合） */}
            {showHistory && (
              <div className="py-2">
                <div className="flex items-center justify-between px-3 py-1 sm:px-4">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{labels.recentSearches}</span>
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    className="-my-2 min-h-[44px] rounded-md px-2 text-xs text-slate-500 transition-colors hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-300"
                  >
                    {labels.clearHistory}
                  </button>
                </div>
                <ul id={listboxId} role="listbox">
                  {history.map((term, index) => (
                    <li key={`history-${term}-${index}`} role="none">
                      <div
                        className={`flex min-h-[44px] w-full items-center justify-between px-1.5 text-slate-700 transition-colors dark:text-slate-200 sm:min-h-[48px] sm:px-2 ${
                          index === currentIndex
                            ? "bg-slate-50 dark:bg-slate-700/50"
                            : "hover:bg-slate-50 dark:hover:bg-slate-700/50"
                        }`}
                      >
                        <button
                          type="button"
                          role="option"
                          id={`${listboxId}-option-${index}`}
                          aria-selected={index === currentIndex}
                          tabIndex={-1}
                          onMouseDown={() => handleSelect(term, { fromHistory: true })}
                          onMouseEnter={() => setHighlight(index, false)}
                          className="flex min-w-0 flex-1 items-center gap-2 rounded-md px-1.5 py-2.5 text-left sm:gap-3 sm:px-2 sm:py-3"
                        >
                          <svg className="w-4 h-4 text-slate-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span className="truncate font-medium">{term}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRemoveHistory(term)}
                          onMouseEnter={() => setHighlight(index, false)}
                          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-300"
                          aria-label={labels.removeHistory(term)}
                        >
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {/* サジェスト表示（入力がある場合） */}
            {!showHistory && displayedSuggestions.length > 0 && (
              <ul id={listboxId} role="listbox" className="max-h-72 overflow-y-auto py-1.5 sm:max-h-80 sm:py-2">
                {displayedSuggestions.map((suggestion, index) => {
                  // サジェストがオブジェクトか文字列かを判定
                  const isObject = typeof suggestion === 'object' && suggestion !== null;
                  const name = isObject ? suggestion.name : suggestion;
                  const type = isObject ? suggestion.type : null;
                  const image = isObject ? suggestion.image : null;
                  const subText = isObject ? suggestion.subText : null;
                  const nameIsScientific = isObject ? Boolean(suggestion.nameIsScientific) : false;
                  const subTextIsScientific = isObject ? Boolean(suggestion.subTextIsScientific) : false;
                  const isNavigable = isObject && Boolean(suggestion.detailPath);

                  return (
                    <li key={`${name}-${index}`} role="none">
                      <button
                        type="button"
                        role="option"
                        id={`${listboxId}-option-${index}`}
                        aria-selected={index === currentIndex}
                        tabIndex={-1}
                        onMouseDown={() => handleSelect(suggestion)}
                        onMouseEnter={() => setHighlight(index, false)}
                        className={`flex min-h-[52px] w-full items-center gap-2.5 px-3 py-2 text-left text-slate-700 transition-all duration-150 dark:text-slate-200 sm:min-h-[56px] sm:gap-3 sm:px-4 sm:py-2.5 ${
                          index === currentIndex
                            ? "bg-gradient-to-r from-slate-50 to-slate-100/50 dark:from-slate-700/70 dark:to-slate-700/30"
                            : "hover:bg-slate-50 dark:hover:bg-slate-700/50"
                        }`}
                      >
                        {/* サムネイル画像またはアイコン */}
                        {isObject ? (
                          <SuggestionThumbnail src={image} alt={name} type={type} />
                        ) : (
                          <div className="w-10 h-10 rounded-lg bg-slate-100 dark:bg-slate-700 flex items-center justify-center flex-shrink-0">
                            <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                          </div>
                        )}

                        {/* テキスト部分 */}
                        <div className="flex-1 min-w-0">
                          <div className="truncate text-sm font-medium">
                            {renderSuggestionScientificText(name, nameIsScientific, type)}
                          </div>
                          {subText && (
                            <div className="truncate text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                              {renderSuggestionScientificText(subText, subTextIsScientific, type)}
                            </div>
                          )}
                        </div>

                        {/* カテゴリバッジ */}
                        {type && (
                          <span className={`hidden flex-shrink-0 rounded-full px-2 py-0.5 text-xs font-medium sm:inline-flex ${getSuggestionBadgeClass(type)}`}>
                            {getSearchTypeLabel(type, locale)}
                          </span>
                        )}
                        {/* 詳細ページへ直接遷移できる候補（種・植物）に矢印を表示 */}
                        {isNavigable && (
                          <svg className="ml-0.5 h-4 w-4 flex-shrink-0 text-slate-300 dark:text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {/* 候補なしメッセージ（IME入力中でない場合） */}
            {showNoResults && (
              <div className="py-4 text-center text-sm text-slate-400 dark:text-slate-500">
                {labels.noResults}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
});

SearchInput.displayName = 'SearchInput';

export default SearchInput;
