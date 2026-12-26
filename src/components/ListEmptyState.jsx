import EmptyStateActions from './EmptyStateActions';

/**
 * 一覧の結果が0件のときの表示（昆虫・植物の一覧で共通）。
 * hasSearch・hasFilters・hasGroup の意味は EmptyStateActions と同じ。
 * haloClassName は虫めがねの後ろの円の色（グラデーションの色のクラス）。
 */
export default function ListEmptyState({
  labels,
  activeFilters,
  hasSearch,
  hasFilters,
  hasGroup = false,
  haloClassName,
  onExampleSearch,
  onResetAll,
  onClearSearch,
  onClearFilters,
}) {
  const hasFilterCriteria = hasFilters || hasGroup;
  const hasAnyCriteria = hasSearch || hasFilterCriteria;
  let hint = labels.emptyHintLoading;
  if (hasSearch && hasFilterCriteria) hint = labels.emptyHintSearchAndFilters;
  else if (hasSearch) hint = labels.emptyHintSearch;
  else if (hasFilterCriteria) hint = labels.emptyHintFilters;

  return (
    <div className="text-center py-16">
      <div className="w-24 h-24 mx-auto mb-6 relative">
        <div className={`absolute inset-0 bg-gradient-to-br ${haloClassName} rounded-full animate-pulse`} />
        <div className="absolute inset-2 bg-white dark:bg-slate-800 rounded-full flex items-center justify-center">
          <svg className="w-10 h-10 text-slate-400 dark:text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>
      <p className="text-lg text-slate-600 dark:text-slate-300 font-semibold mb-2">{labels.emptyTitle}</p>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">{hint}</p>
      {hasAnyCriteria && (
        <p className="text-xs text-slate-400 dark:text-slate-500 mb-4">
          {labels.activeFilters} {activeFilters.map((filter) => `${filter.type}:${filter.value}`).join(' / ')}
        </p>
      )}
      {!hasAnyCriteria && (
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">{labels.tryAnother}</p>
      )}
      <div className="mb-6 flex flex-wrap items-center justify-center gap-2">
        <span className="w-full text-xs text-slate-400 dark:text-slate-500 sm:w-auto">
          {labels.examples}
        </span>
        {labels.exampleSearches.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => onExampleSearch(example)}
            className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 focus:outline-none focus:ring-2 focus:ring-emerald-400 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200 dark:hover:bg-emerald-900/50"
          >
            {example}
          </button>
        ))}
      </div>
      <EmptyStateActions
        hasSearch={hasSearch}
        hasFilters={hasFilters}
        hasGroup={hasGroup}
        labels={labels}
        onResetAll={onResetAll}
        onClearSearch={onClearSearch}
        onClearFilters={onClearFilters}
      />
    </div>
  );
}
