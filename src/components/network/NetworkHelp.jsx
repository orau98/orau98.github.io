import { RELATION_FILTERS } from '../../utils/networkRelations.js';
import { NetworkLegendDetails } from './NetworkLegend';

export default function NetworkHelp({ interactionHint, nodeTypes, relations, hasCurrentInsect, hasCurrentPlant, isEnglish }) {
  return (
    <div className="space-y-3">
      <div className="space-y-1">
        <div className="font-semibold text-slate-900 dark:text-white">{isEnglish ? 'Controls' : '操作'}</div>
        <p>{interactionHint}</p>
      </div>

      <div className="space-y-1">
        <div className="font-semibold text-slate-900 dark:text-white">{isEnglish ? 'Filter' : '絞り込み'}</div>
        <div className="space-y-1.5">
          {RELATION_FILTERS.map((item) => (
            <div key={item.value}>
              <span className="font-medium text-slate-800 dark:text-slate-100">{isEnglish ? item.labelEn : item.label}</span>
              <span className="text-slate-500 dark:text-slate-300">: {isEnglish ? item.helperEn : item.helper}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div className="font-semibold text-slate-900 dark:text-white">{isEnglish ? 'Legend' : '凡例'}</div>
        <div className="rounded-xl border border-slate-200/90 bg-slate-50/90 p-3 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-800/70 dark:text-slate-200">
          <NetworkLegendDetails
            nodeTypes={nodeTypes}
            relations={relations}
            hasCurrentInsect={hasCurrentInsect}
            hasCurrentPlant={hasCurrentPlant}
            isEnglish={isEnglish}
          />
        </div>
      </div>
    </div>
  );
}
