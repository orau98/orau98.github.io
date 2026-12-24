import { localizePath } from './locale.js';

export const buildCurrentPath = (location) => {
  if (!location) return '';
  const pathname = location.pathname || '';
  const search = location.search || '';
  const hash = location.hash || '';
  return `${pathname}${search}${hash}`;
};

// For links that navigate to a detail page:
// - `from`: always points to the current URL (for back/restore)
// - `fromList`: when available, pins the "list page URL" so detail-to-detail
//   navigation still allows "ホームに戻る" to return to the original list state.
export const makeDetailLinkState = (location, { setFromList = false } = {}) => {
  const from = buildCurrentPath(location);
  const existingFromList =
    typeof location?.state?.fromList === 'string' ? location.state.fromList : '';
  const fromList = setFromList ? from : existingFromList;

  const state = { from };
  if (fromList) state.fromList = fromList;
  return state;
};

// An explicit language switch from a search-result detail must retain the
// original list context, localized to the language of the detail. The list's
// ordering can change by language, so this does not copy a scroll offset.
// Without fromList, keep the existing direct/previous-page switch behavior.
export const makeLocaleSwitchState = (location, locale) => {
  const state = location?.state;
  const isInternalPath = (value) => typeof value === 'string' && value.startsWith('/') && !value.startsWith('//');
  if (!isInternalPath(state?.fromList)) return undefined;
  const fromList = localizePath(state.fromList, locale);
  return {
    from: isInternalPath(state.from) ? localizePath(state.from, locale) : fromList,
    fromList,
  };
};

export const getBackTarget = (location, fallback = '/') => {
  const state = location?.state || {};
  if (typeof state.fromList === 'string' && state.fromList) return state.fromList;
  if (typeof state.from === 'string' && state.from) return state.from;
  return fallback;
};

// 一覧から来たときは fromList が付くので、from だけなら別の詳細ページから来ている。
export const isBackToPreviousPage = (location) =>
  Boolean(location?.state?.from) && !location.state.fromList;

// 絞り込みや展開など、ページ内の表示状態を今の履歴に残し、戻ったとき(POP)に読み戻す。
// navigate(replace) で残すと location.key が変わり、#セクション付きのURLでは
// 操作のたびにセクションの先頭へスクロールされるため、履歴の state だけを書き換える。
export const readHistoryView = (key) => {
  try {
    return window.history.state?.usr?.[key];
  } catch {
    return undefined;
  }
};

export const saveHistoryView = (key, value) => {
  try {
    const { state } = window.history;
    // ページ内リンクの直後は state が null。React Router の採番に合わせて idx も残す
    window.history.replaceState({ idx: null, ...state, usr: { ...state?.usr, [key]: value } }, '');
  } catch {}
};

export const buildExplorerListPath = ({
  pathname = '/',
  searchParams = '',
  activeTab = 'insects',
  searchTerm = '',
} = {}) => {
  const params = new URLSearchParams(searchParams);
  params.set('tab', activeTab === 'plants' ? 'plants' : 'insects');

  const query = String(searchTerm || '');
  if (query) params.set('q', query);
  else params.delete('q');

  const serialized = params.toString();
  return `${pathname || '/'}${serialized ? `?${serialized}` : ''}`;
};

export const buildExplorerDetailContext = ({
  pathname = '/',
  searchParams = '',
  activeTab = 'insects',
  searchTerm = '',
  targetPath = '',
  scrollY = 0,
  timestamp = Date.now(),
} = {}) => {
  const returnPath = buildExplorerListPath({
    pathname,
    searchParams,
    activeTab,
    searchTerm,
  });

  return {
    returnPath,
    navigationState: {
      from: returnPath,
      fromList: returnPath,
    },
    scrollRestore: {
      y: Number.isFinite(Number(scrollY)) ? Number(scrollY) : 0,
      tab: activeTab === 'plants' ? 'plants' : 'insects',
      from: returnPath,
      to: String(targetPath || ''),
      ts: Number.isFinite(Number(timestamp)) ? Number(timestamp) : Date.now(),
    },
  };
};
