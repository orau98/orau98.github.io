import { useId, useRef, useState } from 'react';
import { Badge } from './ui';
import {
  EMPTY_INSECT_FILTERS,
  countDetailFilters,
  filterPlantInsects,
  getInsectFilterOptions,
  getInsectGroups,
  switchInsectGroup,
} from '../utils/plantInsectFilters';

// 一目で見渡せる種数の植物では、科・出現月・写真の絞り込みを出さない
const DETAIL_FILTER_MIN_SPECIES = 20;

const chipClass = (active, height = 'min-h-[36px]') => `inline-flex ${height} items-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition-colors disabled:opacity-50 ${active
  ? 'border-emerald-300 bg-emerald-100 text-emerald-900 dark:border-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-100'
  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'}`;
const ChipCount = ({ children }) => <span className="text-xs font-medium tabular-nums opacity-80">{children}</span>;

const FilterSelect = ({ label, anyLabel, value, options, onChange }) => (
  <label className="min-w-0 text-xs font-medium text-slate-600 dark:text-slate-300">
    {label}
    {/* スマホは16px（iOSは16px未満の入力欄を選ぶと画面を拡大する） */}
    <select
      value={value || ''}
      onChange={(event) => onChange(event.target.value)}
      className="mt-1 block min-h-[44px] w-full rounded-lg border border-slate-300 bg-white px-2.5 text-base text-slate-700 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 sm:text-sm"
    >
      <option value="">{anyLabel}</option>
      {options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </select>
  </label>
);

/**
 * 植物ページの関連昆虫リストの絞り込み欄（分類群のボタン＋科・出現月・写真）。
 * 科・出現月・写真は一覧を下げないよう初期表示では畳み、条件があるときだけ種数とリセットを出す。
 */
export default function PlantInsectFilterBar({
  entries, filters, matchedCount, onChange, isPending = false, photosPending = false, photosUnavailable = false, isEnglish = false,
}) {
  const t = (ja, en) => (isEnglish ? en : ja);
  const panelId = useId();
  const groupNoteId = useId();
  const toggleRef = useRef(null);
  const detailCount = countDetailFilters(filters);
  const [isOpen, setIsOpen] = useState(detailCount > 0);
  const total = entries.length;
  const groups = getInsectGroups(entries);
  const showGroups = groups.length > 1;
  const showDetails = total >= DETAIL_FILTER_MIN_SPECIES || detailCount > 0;
  const showStatus = detailCount > 0 || matchedCount === 0;
  if (!showGroups && !showDetails && !showStatus) return null;

  const groupChips = [{ type: '', label: 'すべて', labelEn: 'All' }, ...groups].map((group) => {
    const next = switchInsectGroup(entries, filters, group.type);
    const count = filterPlantInsects(entries, next).length;
    // 選ぶと科の指定が外れる分類群の種数は条件が違い、「すべて」などと並べると食い違って見える
    const clearsFamily = next.family !== filters.family && count > 0;
    // 「すべて」の種数は、一覧の見出しと同じあいだは出さない（科・出現月・写真で絞ると変わるので出す）
    return { ...group, next, count, clearsFamily, showCount: !clearsFamily && (group.type !== '' || count !== total) };
  });
  const options = isOpen || detailCount > 0 ? getInsectFilterOptions(entries, filters) : null;
  const waiting = isPending || (filters.photo && photosPending);
  const update = (patch) => onChange({ ...filters, ...patch });
  const withCount = (label, count) => t(`${label}（${count}）`, `${label} (${count})`);
  const monthLabel = (month) => t(`${month}月`, new Date(2000, month - 1).toLocaleString('en', { month: 'short' }));
  let status = t(`${total}種中${matchedCount}種が該当`, `${matchedCount} of ${total} species match`);
  if (waiting) status = t('データを読み込み中です…', 'Loading data…');
  else if (matchedCount === 0) status = t(`${total}種の中に条件に合う昆虫はいません。`, `None of the ${total} species match.`);

  return (
    <div className="mb-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('昆虫を絞り込む', 'Filter insects')}>
        {showGroups && groupChips.map(({ type, label, labelEn, next, count, clearsFamily, showCount }) => {
          const active = filters.group === type;
          return (
            <button
              key={type || 'all'}
              type="button"
              aria-pressed={active}
              aria-describedby={clearsFamily ? groupNoteId : undefined}
              disabled={!active && count === 0}
              onClick={() => onChange(next)}
              className={chipClass(active)}
            >
              {t(label, labelEn)}
              {showCount && <ChipCount>{count}</ChipCount>}
            </button>
          );
        })}
        {showDetails && (
          <button
            ref={toggleRef}
            type="button"
            aria-expanded={isOpen}
            aria-controls={panelId}
            onClick={() => setIsOpen(!isOpen)}
            className={chipClass(false)}
          >
            {t('科・出現月・写真で絞る', 'Family, month, photos')}
            {detailCount > 0 && <Badge tone="brand" className="px-1.5 py-0 tabular-nums">{detailCount}</Badge>}
            <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={`h-3.5 w-3.5 ${isOpen ? 'rotate-180' : ''}`}>
              <path d="m5 8 5 5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        )}
      </div>
      {showGroups && groupChips.some(({ clearsFamily }) => clearsFamily) && (
        <p id={groupNoteId} className="mt-2 text-xs text-slate-600 dark:text-slate-300">
          {t(`種数のない分類群を選ぶと、${filters.family}の指定が外れます。`,
            `Selecting a group without a count clears the ${filters.family} filter.`)}
        </p>
      )}

      {showDetails && (
        <div id={panelId} hidden={!isOpen}>
          {isOpen && (
            <div className="mt-3 grid grid-cols-2 items-end gap-2 sm:flex sm:flex-wrap">
              <FilterSelect
                label={t('科', 'Family')}
                anyLabel={t('指定なし', 'Any')}
                value={filters.family}
                options={options.families.map(([family, count]) => [family, withCount(family, count)])}
                onChange={(family) => update({ family })}
              />
              <FilterSelect
                label={t('成虫の出現月', 'Month adults appear')}
                anyLabel={t('指定なし', 'Any')}
                value={filters.month}
                options={options.months.map(([month, count]) => [month, withCount(monthLabel(month), count)])}
                onChange={(month) => update({ month: Number(month) })}
              />
              <button
                type="button"
                aria-pressed={filters.photo}
                disabled={photosUnavailable || (!filters.photo && (photosPending || options.photoCount === 0))}
                onClick={() => update({ photo: !filters.photo })}
                className={`${chipClass(filters.photo, 'min-h-[44px]')} justify-center`}
              >
                {t('写真あり', 'With photos')}
                {!photosPending && !photosUnavailable && <ChipCount>{options.photoCount}</ChipCount>}
              </button>
            </div>
          )}
        </div>
      )}

      <div className={showStatus ? 'mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-700 dark:text-slate-200' : undefined}>
        <p role="status" className="min-w-0">
          {showStatus && status}
          {showDetails && photosUnavailable && (
            <span className="mt-2 block text-xs text-slate-600 dark:text-slate-300">
              {t('写真情報を取得できないため、写真の有無にかかわらず表示しています。',
                'Photo information is unavailable. Results include species with and without photos.')}
            </span>
          )}
          {!waiting && options?.undatedCount > 0 && (
            <span className="block text-xs text-slate-500 dark:text-slate-400">
              {t(`出現月の記録がない${options.undatedCount}種は含みません。`,
                `${options.undatedCount} species without adult-season records are not included.`)}
            </span>
          )}
        </p>
        {showStatus && (
          <button
            type="button"
            onClick={() => {
              onChange(EMPTY_INSECT_FILTERS);
              toggleRef.current?.focus({ preventScroll: true });
            }}
            className="inline-flex min-h-[44px] items-center font-semibold text-emerald-800 underline underline-offset-4 dark:text-emerald-200"
          >
            {t('絞り込みをリセット', 'Reset filters')}
          </button>
        )}
      </div>
    </div>
  );
}
