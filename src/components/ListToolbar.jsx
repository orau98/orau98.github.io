import { useId, useRef, useState } from 'react';

const buttonBase =
  'inline-flex items-center justify-center rounded-lg border px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-offset-2 dark:focus:ring-offset-slate-900';

const formatCount = (value, locale) =>
  Number(value || 0).toLocaleString(locale === 'en' ? 'en-US' : 'ja-JP');

/**
 * 絞り込みチップの列。
 * scrollable: スマホでは折り返さず横スクロールの1行にする（結果を初期画面から押し出さないため）。
 * sm以上は従来どおり見出し付きで折り返す。chip.count があれば件数を添える。
 */
export function PresetFilterChips({ label, chips = [], scrollable = false, locale = 'ja' }) {
  if (!chips.length) return null;
  const renderChip = (chip) => (
    <button
      key={chip.key}
      type="button"
      onClick={chip.onClick}
      aria-pressed={chip.active}
      className={`${buttonBase} ${scrollable ? 'shrink-0 whitespace-nowrap' : ''} ${
        chip.active
          ? 'border-emerald-300 bg-emerald-100 text-emerald-800 focus:ring-emerald-400 dark:border-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200'
          : 'border-slate-200 bg-white/80 text-slate-600 hover:bg-slate-50 focus:ring-slate-300 dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700'
      } ${!chip.active && chip.count === 0 ? 'opacity-50' : ''}`}
    >
      {chip.label}
      {typeof chip.count === 'number' && (
        <span
          className={`ml-1.5 font-medium tabular-nums ${
            chip.active ? 'text-emerald-800 dark:text-emerald-200' : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {formatCount(chip.count, locale)}
        </span>
      )}
    </button>
  );

  if (scrollable) {
    return (
      <div role="group" aria-label={label || undefined}>
        <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 py-1 scrollbar-none scroll-fade-right sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:py-0 sm-scroll-fade-none">
          {label && (
            <span className="hidden shrink-0 text-xs font-semibold text-slate-500 dark:text-slate-400 sm:inline">
              {label}
            </span>
          )}
          {chips.map(renderChip)}
          {/* 最後のチップが右端のフェードに隠れたままにならないよう末尾に余白を足す */}
          <span aria-hidden="true" className="w-5 shrink-0 sm:hidden" />
        </div>
      </div>
    );
  }

  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 sm:mt-3">
      {label && (
        <span className="w-full text-xs font-semibold text-slate-500 dark:text-slate-400 sm:w-auto">
          {label}
        </span>
      )}
      {chips.map(renderChip)}
    </div>
  );
}

const selectClassName =
  'min-h-11 max-w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 focus:border-transparent focus:ring-2 focus:ring-emerald-500 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 sm:min-h-0';

const ViewModeToggle = ({ viewMode, onViewModeChange, labels }) => (
  <div role="group" aria-label={labels.view} className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 dark:border-slate-700 dark:bg-slate-800">
    {[
      { value: 'cards', label: labels.cards },
      { value: 'compact', label: labels.compact },
    ].map((item) => (
      <button
        key={item.value}
        type="button"
        onClick={() => onViewModeChange(item.value)}
        className={`min-h-11 rounded-md px-3 py-1.5 text-xs font-semibold transition focus-visible:ring-2 focus-visible:ring-emerald-500 sm:min-h-0 ${
          viewMode === item.value
            ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
            : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700'
        }`}
        aria-pressed={viewMode === item.value}
      >
        {item.label}
      </button>
    ))}
  </div>
);

const SortSelect = ({ sortMode, onSortModeChange, sortOptions, label }) => (
  <label className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
    {label}
    <select
      value={sortMode}
      onChange={(event) => onSortModeChange(event.target.value)}
      className={selectClassName}
    >
      {sortOptions.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  </label>
);

function PerPageSelect({ value = 'auto', autoItemsPerPage, onChange, labels }) {
  if (!onChange) return null;
  return (
    <label className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
      {labels.perPage}
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={selectClassName}
      >
        <option value="auto">{labels.autoPerPage ? labels.autoPerPage(autoItemsPerPage) : 'Auto'}</option>
        {[20, 50, 100].map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

/** 表示設定は、PCでは見出し行の下、スマホでは絞り込みシート内に展開する。 */
export function ListDisplayControls({
  viewMode,
  onViewModeChange,
  sortMode,
  onSortModeChange,
  sortOptions = [],
  itemsPerPageValue = 'auto',
  autoItemsPerPage,
  onItemsPerPageChange,
  labels,
}) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const triggerRef = useRef(null);
  const handleKeyDown = (event) => {
    if (!open || event.key !== 'Escape') return;
    // スマホの絞り込みシートまで同時に閉じない。
    event.stopPropagation();
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className="mt-3 sm:contents" onKeyDown={handleKeyDown}>
      <button
        type="button"
        ref={triggerRef}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        className="inline-flex min-h-11 w-full items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 focus-visible:ring-2 focus-visible:ring-emerald-500 dark:text-slate-300 dark:hover:bg-slate-800 sm:min-h-0 sm:w-auto"
      >
        {labels.displaySettings}
        <svg className={`h-3 w-3 transition-transform ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      <div id={panelId} hidden={!open} className="basis-full border-t border-slate-200 pt-2 dark:border-slate-700">
        <div className="flex flex-col items-start gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:justify-end sm:gap-3">
          <ViewModeToggle viewMode={viewMode} onViewModeChange={onViewModeChange} labels={labels} />
          <SortSelect
            sortMode={sortMode}
            onSortModeChange={onSortModeChange}
            sortOptions={sortOptions}
            label={labels.sort}
          />
          <PerPageSelect
            value={itemsPerPageValue}
            autoItemsPerPage={autoItemsPerPage}
            onChange={onItemsPerPageChange}
            labels={labels}
          />
        </div>
      </div>
    </div>
  );
}
