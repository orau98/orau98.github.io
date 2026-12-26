// 一覧の「フィルター解除」で外す条件。条件を増やすときはここに足す
// （noindex の判定・フィルター解除・すべてリセット・トップの先読みの判定が使う）
export const INSECT_FILTER_QUERY_KEYS = Object.freeze(['ihost', 'ifamily', 'igenus', 'imonth', 'iseason', 'iphoto']);
export const PLANT_FILTER_QUERY_KEYS = Object.freeze(['pfamily', 'porder', 'pvisit', 'phost', 'pphoto']);

// 検索・絞り込み・ページングされた一覧を表すURLパラメータ。
// SEOのnoindex判定と、トップ向け発見導線の表示条件で共用する。
// tab / iview / pview / sort / per-page は表示方法だけを変えるため含めない。
export const EXPLORER_RESULT_QUERY_KEYS = Object.freeze([
  'q',
  'search',
  'term',
  'classification',
  'page',
  'redirect',
  'ipage',
  'igroup',
  ...INSECT_FILTER_QUERY_KEYS,
  'ppage',
  ...PLANT_FILTER_QUERY_KEYS,
]);

export const hasExplorerResultQuery = (query = '') => {
  const params = query instanceof URLSearchParams
    ? query
    : new URLSearchParams(String(query || '').replace(/^\?/, ''));
  return EXPLORER_RESULT_QUERY_KEYS.some((key) => params.has(key));
};

// 一覧の入力・検索確定・タブ移動で共通のURL更新。
// 検索語の空白処理と履歴の push / replace は呼び出し側に任せる。
export const buildExplorerSearchParams = (current, tab, query) => {
  const params = new URLSearchParams(current);
  if (tab) params.set('tab', tab);
  else params.delete('tab');
  if (query) params.set('q', query);
  else params.delete('q');
  return params;
};
