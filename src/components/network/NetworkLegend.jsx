import { RELATION_STYLES, relationStyleLabel } from '../../utils/networkRelations.js';

// 図の上に常に表示するコンパクト凡例。
// 点の色は、図に描く色（networkCanvas.js の NODE_COLORS）と同じ系統にし、グラフに存在するノード種別だけを出す
export function NetworkLegendStrip({ nodeTypes, relations, hasCollapsedGroups, isEnglish }) {
  return (
    <div className="flex flex-nowrap items-center gap-x-3 gap-y-1 whitespace-nowrap text-xs text-slate-600 dark:text-slate-300 sm:flex-wrap">
      <span className="font-semibold text-slate-500 dark:text-slate-400">{isEnglish ? 'Legend' : '凡例'}</span>
      {hasCollapsedGroups && <span className="inline-flex shrink-0 items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-indigo-500" aria-hidden="true" />{isEnglish ? 'Family group (number = species; select to expand)' : '科のまとまり（数字＝種数・選ぶと展開）'}</span>}
      {nodeTypes.has('insect-current') && (
        <span className="inline-flex items-center gap-1.5">
          <span className="relative inline-flex h-3 w-3 items-center justify-center" aria-hidden="true">
            <span className="absolute inset-0 rounded-full border border-slate-700/80 dark:border-slate-100/90"></span>
            <span className="h-1.5 w-1.5 rounded-full bg-rose-400"></span>
          </span>
          {isEnglish ? 'Current insect' : '現在の昆虫'}
        </span>
      )}
      {nodeTypes.has('plant-current') && (
        <span className="inline-flex items-center gap-1.5">
          <span className="relative inline-flex h-3 w-3 items-center justify-center" aria-hidden="true">
            <span className="absolute inset-0 rounded-full border border-slate-700/80 dark:border-slate-100/90"></span>
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400"></span>
          </span>
          {isEnglish ? 'Current plant' : '現在の植物'}
        </span>
      )}
      {(nodeTypes.has('insect') || nodeTypes.has('insect-host')) && (
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-sky-400" aria-hidden="true"></span>
          {(nodeTypes.has('insect-flower') || nodeTypes.has('insect-both'))
            ? (isEnglish ? 'Host-plant insect' : '食草昆虫')
            : (isEnglish ? 'Insect' : '昆虫')}
        </span>
      )}
      {nodeTypes.has('insect-flower') && (
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" aria-hidden="true"></span>{isEnglish ? 'Flower-visit insect' : '訪花昆虫'}
        </span>
      )}
      {nodeTypes.has('insect-both') && (
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-violet-400" aria-hidden="true"></span>{isEnglish ? 'Host + flower insect' : '食草＋訪花昆虫'}
        </span>
      )}
      {nodeTypes.has('plant-host') && (
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden="true"></span>
          {(nodeTypes.has('plant-flower') || nodeTypes.has('plant-both'))
            ? (isEnglish ? 'Host plant' : '食草植物')
            : (isEnglish ? 'Plant' : '植物')}
        </span>
      )}
      {nodeTypes.has('plant-flower') && (
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-amber-400" aria-hidden="true"></span>{isEnglish ? 'Flower-visit plant' : '訪花植物'}
        </span>
      )}
      {nodeTypes.has('plant-both') && (
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-lime-400" aria-hidden="true"></span>{isEnglish ? 'Host + flower plant' : '食草＋訪花植物'}
        </span>
      )}
      {relations.has('host') && (
        <span className="inline-flex items-center gap-1.5">
          <span className={`inline-block w-6 border-t-2 ${RELATION_STYLES.host.legendClass}`} aria-hidden="true"></span>
          {relationStyleLabel('host', isEnglish)}
        </span>
      )}
      {relations.has('flower') && (
        <span className="inline-flex items-center gap-1.5">
          <span className={`inline-block w-6 border-t-2 ${RELATION_STYLES.flower.legendClass}`} style={{ borderTopStyle: 'dashed' }} aria-hidden="true"></span>
          {relationStyleLabel('flower', isEnglish)}
        </span>
      )}
      {relations.has('both') && (
        <span className="inline-flex items-center gap-1.5">
          <span className={`inline-block w-6 border-t-2 ${RELATION_STYLES.both.legendClass}`} style={{ borderTopStyle: 'dotted' }} aria-hidden="true"></span>
          {relationStyleLabel('both', isEnglish)}
        </span>
      )}
    </div>
  );
}

// 使い方の説明の中に出す凡例。中心の種と線の種類まで詳しく書く
export function NetworkLegendDetails({ nodeTypes, relations, hasCurrentInsect, hasCurrentPlant, isEnglish }) {
  return (
    <>
      <div className="space-y-1">
        {(hasCurrentInsect || hasCurrentPlant) && (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-300">
            <span className="relative inline-flex h-3.5 w-3.5 items-center justify-center">
              <span className="absolute inset-0 rounded-full border border-slate-700/80 dark:border-slate-100/90"></span>
              <span className="h-1.5 w-1.5 rounded-full bg-slate-500 dark:bg-slate-100"></span>
            </span>
            <span>{isEnglish ? 'Outlined node is the focus of this page' : '外枠付きノードが現在ページの中心'}</span>
          </div>
        )}
        {hasCurrentInsect && (
          <div className="flex items-center gap-2">
            <span className="relative inline-flex h-3.5 w-3.5 items-center justify-center">
              <span className="absolute inset-0 rounded-full border border-slate-700/80 dark:border-slate-100/90"></span>
              <span className="h-2 w-2 rounded-full bg-rose-400"></span>
            </span>
            <span>{isEnglish ? 'Current insect' : '現在の昆虫'}</span>
          </div>
        )}
        {hasCurrentPlant && (
          <div className="flex items-center gap-2">
            <span className="relative inline-flex h-3.5 w-3.5 items-center justify-center">
              <span className="absolute inset-0 rounded-full border border-slate-700/80 dark:border-slate-100/90"></span>
              <span className="h-2 w-2 rounded-full bg-emerald-400"></span>
            </span>
            <span>{isEnglish ? 'Current plant' : '現在の植物'}</span>
          </div>
        )}
        {nodeTypes.has('plant-host') && (
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-emerald-500"></span>
            <span>{isEnglish ? 'Host plant' : '食草・寄主植物'}</span>
          </div>
        )}
        {nodeTypes.has('plant-flower') && (
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-amber-400"></span>
            <span>{isEnglish ? 'Flower-visit plant' : '訪花植物'}</span>
          </div>
        )}
        {nodeTypes.has('plant-both') && (
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-lime-400"></span>
            <span>{isEnglish ? 'Host + flower' : '食草＋訪花'}</span>
          </div>
        )}
        {nodeTypes.has('insect-host') && (
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-sky-400"></span>
            <span>{isEnglish ? 'Host-plant insect' : '食草昆虫'}</span>
          </div>
        )}
        {nodeTypes.has('insect-flower') && (
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-amber-400"></span>
            <span>{isEnglish ? 'Flower-visit insect' : '訪花昆虫'}</span>
          </div>
        )}
        {nodeTypes.has('insect-both') && (
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-violet-400"></span>
            <span>{isEnglish ? 'Host + flower insect' : '食草＋訪花昆虫'}</span>
          </div>
        )}
        {nodeTypes.has('insect') && (
          <div className="flex items-center gap-2">
            <span className="w-3 h-3 rounded-full bg-sky-400"></span>
            <span>{isEnglish ? 'Related insects' : '関連する昆虫'}</span>
          </div>
        )}
      </div>
      {(relations.has('host') || relations.has('flower') || relations.has('both')) && (
        <div className="pt-2 mt-2 border-t border-slate-200/90 dark:border-slate-600/80 space-y-1">
          <div className="text-xs font-semibold text-slate-500 dark:text-slate-300">{isEnglish ? 'Line meaning' : '線の意味'}</div>
          {relations.has('host') && (
            <div className="flex items-center gap-2">
              <span className={`inline-block w-7 border-t-2 ${RELATION_STYLES.host.legendClass}`} aria-hidden="true"></span>
              <span>{relationStyleLabel('host', isEnglish)}<span className="sr-only">{isEnglish ? ' (solid line, green)' : '（実線・緑）'}</span></span>
            </div>
          )}
          {relations.has('flower') && (
            <div className="flex items-center gap-2">
              <span
                className={`inline-block w-7 border-t-2 ${RELATION_STYLES.flower.legendClass}`}
                style={{ borderTopStyle: 'dashed' }}
                aria-hidden="true"
              ></span>
              <span>{relationStyleLabel('flower', isEnglish)}<span className="sr-only">{isEnglish ? ' (dashed line, amber)' : '（破線・黄）'}</span></span>
            </div>
          )}
          {relations.has('both') && (
            <div className="flex items-center gap-2">
              <span
                className={`inline-block w-7 border-t-2 ${RELATION_STYLES.both.legendClass}`}
                style={{ borderTopStyle: 'dotted', borderTopWidth: '2px' }}
                aria-hidden="true"
              ></span>
              <span>{relationStyleLabel('both', isEnglish)}<span className="sr-only">{isEnglish ? ' (dotted line, violet)' : '（点線・紫）'}</span></span>
            </div>
          )}
        </div>
      )}
    </>
  );
}
