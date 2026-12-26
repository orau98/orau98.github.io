/** 昆虫と植物の一覧で共通の文言。一覧ごとに違う文言は、それぞれの一覧で足す */
export const buildListLabels = (isEnglish) => ({
  // 絞り込み
  filterTitle: isEnglish ? 'Advanced filters' : '詳細フィルタ',
  filteredBy: isEnglish ? 'Filtered by:' : '絞り込み:',
  resetAll: isEnglish ? 'Reset all' : 'すべてリセット',
  any: isEnglish ? 'Any' : '指定なし',
  family: isEnglish ? 'Family' : '科',
  photo: isEnglish ? 'Photo' : '写真',
  withPhoto: isEnglish ? 'With photos' : '写真あり',
  presetLabel: isEnglish ? 'Quick filters:' : 'クイック絞り込み:',
  filtersButton: isEnglish ? 'Filters' : '絞り込み',
  clearFilterLabel: (type) => (isEnglish ? `Clear ${type} filter` : `${type}フィルターを解除`),
  // 件数はタブや絞り込みボタンと同じくカンマ区切りで表示する（9952 → 9,952）
  resultCount: (value) => {
    const formatted = Number(value || 0).toLocaleString(isEnglish ? 'en-US' : 'ja-JP');
    return isEnglish ? `${formatted} results` : `${formatted} 件が見つかりました`;
  },
  // 表示設定
  displaySettings: isEnglish ? 'Display settings' : '表示設定',
  view: isEnglish ? 'View' : '表示',
  cards: isEnglish ? 'Cards' : 'カード',
  compact: isEnglish ? 'Compact' : 'コンパクト',
  perPage: isEnglish ? 'Per page' : '表示件数',
  autoPerPage: (value) => (isEnglish ? `Auto (${value})` : `自動 (${value})`),
  sort: isEnglish ? 'Sort' : '並び替え',
  sortImage: isEnglish ? 'Photos first' : '写真あり優先',
  sortRelevance: isEnglish ? 'Best match' : '一致度順',
  sortName: isEnglish ? 'Name' : '名前順',
  sortFamily: isEnglish ? 'Family' : '科順',
  // 0件のとき
  activeFilters: isEnglish ? 'Current filters:' : '現在の条件:',
  searchOnlyClear: isEnglish ? 'Clear search only' : '検索のみクリア',
  clearSearch: isEnglish ? 'Clear search' : '検索をクリア',
  clearFilters: isEnglish ? 'Clear filters' : 'フィルター解除',
  emptyHintLoading: isEnglish
    ? 'The list is still loading. Please try again shortly.'
    : '登録データを確認中です。時間をおいて再読み込みしてください。',
  emptyHintFilters: isEnglish
    ? 'Relax one or more filters to see results.'
    : 'フィルター条件を緩めると結果が表示される可能性があります。',
});
