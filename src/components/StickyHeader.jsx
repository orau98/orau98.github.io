import { useState, useEffect, useRef } from 'react';
import { InsectIcon, PlantIcon } from './CatalogTabIcons';
import SearchInput from './SearchInput';
import {
  isEnglishLocale,
} from '../utils/locale';
import LocaleSwitcher from './LocaleSwitcher';
import ThemeToggle from './ThemeToggle';

const StickyHeader = ({ 
  activeTab, 
  setActiveTab, 
  searchTerm, 
  onSearchChange,
  suggestions = [],
  suggestionQuery,
  onSelectSuggestion,
  onSubmitSearch,
  onNeedInsectsData,
  onNeedPlantsData,
  theme,
  setTheme,
  inputRef,
  locale = 'ja',
  onVisibilityChange
}) => {
  const isEnglish = isEnglishLocale(locale);
  const [isVisible, setIsVisible] = useState(false);
  const headerBarRef = useRef(null);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    const heroEl = document.getElementById('hero-section');
    const canObserve = heroEl && 'IntersectionObserver' in window;

    if (canObserve) {
      const observer = new IntersectionObserver(
        (entries) => {
          const entry = entries && entries[0];
          // Show when hero is out of view (or not intersecting)
          setIsVisible(!(entry && entry.isIntersecting));
        },
        {
          root: null,
          threshold: 0,
          // Start showing slightly before the hero fully disappears
          rootMargin: '-120px 0px 0px 0px',
        },
      );
      observer.observe(heroEl);
      return () => observer.disconnect();
    }

    // Fallback: scroll threshold
    const handleScroll = () => setIsVisible(window.scrollY > 400);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return undefined;

    const root = document.documentElement;
    const update = () => {
      const h = isVisible && headerBarRef.current
        ? headerBarRef.current.getBoundingClientRect().height
        : 0;
      root.style.setProperty('--app-sticky-header-height', `${Math.max(0, Math.round(h))}px`);
    };

    update();
    window.addEventListener('resize', update, { passive: true });
    return () => {
      window.removeEventListener('resize', update);
      root.style.setProperty('--app-sticky-header-height', '0px');
    };
  }, [isVisible]);

  useEffect(() => {
    if (typeof onVisibilityChange === 'function') {
      onVisibilityChange(isVisible);
    }
  }, [isVisible, onVisibilityChange]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === 'insects' && onNeedInsectsData) onNeedInsectsData();
    if (tab === 'plants' && onNeedPlantsData) onNeedPlantsData();
    
    // Scroll to the list container instead of a fixed pixel position
    try {
      const el = document.getElementById('explorer-results');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } catch { /* ignore */ }
  };

  return (
    <>
    {/* 注意: ここにレイアウト用スペーサーを置いてはいけない。
        このコンポーネントはヒーローより上のDOMにあり、表示判定はヒーローの
        IntersectionObserverなので、表示時にスペーサーで下の内容（ヒーロー）を
        押し下げると「表示→ヒーロー再進入→非表示→収縮→ヒーロー退出→表示…」の
        自励発振（画面のガタつき）が起きる。ヘッダーはfixedオーバーレイのみとする */}
    <div
      id="sticky-header"
      aria-hidden={!isVisible}
      inert={!isVisible ? true : undefined}
      className={`fixed top-0 left-0 right-0 z-[60] transform transition-transform duration-300 ease-in-out ${
        isVisible ? 'translate-y-0' : '-translate-y-full pointer-events-none'
      }`}
    >
      <div
        ref={headerBarRef}
        className="border-b border-slate-200 bg-white/95 px-3 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)] shadow-lg backdrop-blur-md dark:border-slate-700 dark:bg-slate-900/95 sm:px-4"
      >
        <div className="mx-auto flex max-w-6xl items-center gap-2 sm:gap-3 lg:gap-4">
            {/* Logo / Top Button */}
            <button
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="flex-shrink-0 rounded-full p-2 text-emerald-600 transition-colors hover:bg-slate-100 dark:text-emerald-400 dark:hover:bg-slate-800"
              aria-label={isEnglish ? 'Back to top' : 'トップへ戻る'}
            >
              <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7" />
              </svg>
            </button>

            {/* Search Bar - Compact */}
            <div className="relative min-w-0 flex-1 lg:max-w-2xl">
              <SearchInput
                ref={inputRef}
                value={searchTerm}
                onChange={onSearchChange}
                placeholder={`${activeTab === 'plants'
                  ? isEnglish ? 'plants' : '植物'
                  : isEnglish ? 'insects' : '昆虫'}${isEnglish ? ' search...' : 'を検索...'}`}
                suggestions={suggestions} suggestionQuery={suggestionQuery}
                onSelectSuggestion={onSelectSuggestion}
                onSubmit={onSubmitSearch}
                ariaLabel={
                  activeTab === 'plants'
                    ? isEnglish ? 'Search plants' : '植物を検索'
                    : isEnglish ? 'Search insects' : '昆虫を検索'
                }
                historyScope={activeTab}
                locale={locale}
                compact
              />
            </div>
            {/* Tabs - Compact */}
            <div role="group" aria-label={isEnglish ? 'Switch between insects and plants' : '昆虫/植物の切り替え'} className="flex flex-shrink-0 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
              <button
                onClick={() => handleTabChange('insects')}
                className={`flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-all sm:gap-1.5 sm:px-3 sm:text-sm ${
                  activeTab === 'insects'
                    ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                aria-label={isEnglish ? 'Insects tab' : '昆虫タブ'}
                aria-pressed={activeTab === 'insects'}
              >
                <InsectIcon className="w-4 h-4" />
                <span className="hidden sm:inline">{isEnglish ? 'Insects' : '昆虫'}</span>
              </button>
              <button
                onClick={() => handleTabChange('plants')}
                className={`flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-md px-2 py-1.5 text-xs font-medium transition-all sm:gap-1.5 sm:px-3 sm:text-sm ${
                  activeTab === 'plants'
                    ? 'bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
                aria-label={isEnglish ? 'Plants tab' : '植物タブ'}
                aria-pressed={activeTab === 'plants'}
              >
                <PlantIcon className="w-4 h-4" />
                <span className="hidden sm:inline">{isEnglish ? 'Plants' : '植物'}</span>
              </button>
            </div>

            <div className="hidden flex-shrink-0 items-center gap-2 lg:flex">
              <LocaleSwitcher locale={locale} compact />

              {/* Theme toggle */}
              <ThemeToggle theme={theme} setTheme={setTheme} locale={locale} variant="compact" />
            </div>
        </div>
      </div>
    </div>
    </>
  );
};

export default StickyHeader;
