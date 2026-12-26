import { RELATION_FILTERS } from '../../utils/networkRelations.js';

export default function NetworkRelationFilter({ value, isCompactPanel, isEnglish, onChange }) {
  return (
    <div className="inline-flex flex-wrap rounded-lg overflow-hidden border border-slate-200 dark:border-slate-600">
      {RELATION_FILTERS.map((item) => {
        const active = value === item.value;
        return (
          <button
            key={item.value}
            type="button"
            onClick={() => onChange(item.value)}
            aria-pressed={active}
            title={isEnglish ? item.helperEn : item.helper}
            className={`px-2.5 py-1.5 text-xs font-semibold border-l first:border-l-0 border-slate-200 dark:border-slate-600 ${
              active
                ? 'bg-slate-100 text-slate-900 dark:bg-slate-700 dark:text-white'
                : 'bg-white/70 text-slate-700 hover:bg-white dark:bg-slate-900/40 dark:text-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {isCompactPanel ? (isEnglish ? item.shortLabelEn : item.shortLabel) : (isEnglish ? item.labelEn : item.label)}
          </button>
        );
      })}
    </div>
  );
}
