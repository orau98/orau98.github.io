export default function ListEmptyState({
  kind, ui, emptyStateHint, activeFilterSummary, hasSearchQuery, hasFilterCriteria,
  applyExampleSearch, resetAll, clearSearch, clearFilters,
}) {
  const hasAnyCriteria = hasSearchQuery || hasFilterCriteria;
  const colors = kind === 'plant'
    ? 'from-emerald-100 to-teal-100 dark:from-emerald-900/30 dark:to-teal-900/30'
    : 'from-blue-100 to-emerald-100 dark:from-blue-900/30 dark:to-emerald-900/30';
  const clearLabel = hasSearchQuery
    ? (hasFilterCriteria ? ui.searchOnlyClear : ui.clearSearch)
    : ui.clearFilters;

  return (
    <div className="text-center py-16">
      <div className="w-24 h-24 mx-auto mb-6 relative">
        <div className={`absolute inset-0 rounded-full bg-gradient-to-br animate-pulse ${colors}`} />
        <div className="absolute inset-2 bg-white dark:bg-slate-800 rounded-full flex items-center justify-center">
          <svg className="w-10 h-10 text-slate-400 dark:text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
      </div>
      <p className="text-lg text-slate-600 dark:text-slate-300 font-semibold mb-2">{ui.emptyTitle}</p>
      <p className="text-sm text-slate-500 dark:text-slate-400 mb-2">{emptyStateHint}</p>
      {hasAnyCriteria && (
        <p className="text-xs text-slate-400 dark:text-slate-500 mb-4">
          {ui.activeFilters} {activeFilterSummary}
        </p>
      )}
      {!hasAnyCriteria && (
        <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">{ui.tryAnother}</p>
      )}
      <div className="mb-6 flex flex-wrap items-center justify-center gap-2">
        <span className="w-full text-xs text-slate-400 dark:text-slate-500 sm:w-auto">
          {ui.examples}
        </span>
        {ui.exampleSearches.map((example) => (
          <button
            key={example}
            type="button"
            onClick={() => applyExampleSearch(example)}
            className="rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 focus:outline-none focus:ring-2 focus:ring-emerald-400 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200 dark:hover:bg-emerald-900/50"
          >
            {example}
          </button>
        ))}
      </div>
      {hasAnyCriteria && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={resetAll}
            className="ui-btn ui-btn-secondary"
          >
            {ui.resetAll}
          </button>
          <button
            type="button"
            onClick={hasSearchQuery ? clearSearch : clearFilters}
            className="ui-btn ui-btn-secondary"
          >
            {clearLabel}
          </button>
        </div>
      )}
    </div>
  );
}
