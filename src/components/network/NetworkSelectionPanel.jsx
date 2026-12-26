// 選択中の種の詳細。名前・学名・操作のボタンと、関係する種の一覧を出す。

const NODE_BADGES = {
  'plant-current': {
    label: '植物',
    labelEn: 'Plant',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-900/60'
  },
  'plant-host': {
    label: '食草',
    labelEn: 'Host plant',
    className: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-200 dark:border-emerald-900/60'
  },
  'plant-flower': {
    label: '訪花植物',
    labelEn: 'Flower-visit plant',
    className: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-900/60'
  },
  'plant-both': {
    label: '食草＋訪花',
    labelEn: 'Host + flower',
    className: 'bg-lime-50 text-lime-700 border-lime-200 dark:bg-lime-950/40 dark:text-lime-200 dark:border-lime-900/60'
  },
  'insect-current': {
    label: '現在の昆虫',
    labelEn: 'Current insect',
    className: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-200 dark:border-rose-900/60'
  },
  'insect-host': {
    label: '食草昆虫',
    labelEn: 'Host-plant insect',
    className: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-200 dark:border-sky-900/60'
  },
  'insect-flower': {
    label: '訪花昆虫',
    labelEn: 'Flower-visit insect',
    className: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-900/60'
  },
  'insect-both': {
    label: '食草＋訪花',
    labelEn: 'Host + flower',
    className: 'bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-950/40 dark:text-violet-200 dark:border-violet-900/60'
  },
  insect: {
    label: '昆虫',
    labelEn: 'Insect',
    className: 'bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950/40 dark:text-sky-200 dark:border-sky-900/60'
  }
};

const PLAIN_CHIP = 'bg-slate-50 border-slate-200 text-slate-700 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700';
const FLOWER_CHIP = 'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-950/40 dark:border-amber-900/60 dark:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40';

function RelatedSpecies({ heading, items, chipClassName, isEnglish, onSelect }) {
  return (
    <div>
      <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">{heading}</div>
      {items.length === 0 ? (
        <div className="text-xs text-slate-500 dark:text-slate-400">{isEnglish ? 'Unknown / not recorded' : '不明 / 未登録'}</div>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {items.map(({ name, part }, idx) => (
            <button
              type="button"
              key={`${name}_${part}_${idx}`}
              onClick={() => onSelect(name)}
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs border ${chipClassName}`}
              title={isEnglish ? `Focus ${name}` : `${name}を表示`}
            >
              {name}{part ? `（${part}）` : ''}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function NetworkSelectionPanel({
  node,
  scientificName,
  degree,
  isPinned,
  pinnedNodeCount,
  hostPlants,
  flowerPlants,
  plantInsects,
  isCompactPanel,
  isEnglish,
  onClear,
  onTogglePin,
  onUnpinAll,
  onOpenDetails,
  onFocusName
}) {
  const isPlant = node.type.startsWith('plant');
  const badge = NODE_BADGES[node.type];

  return (
    <div className="min-w-0">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border ${badge.className}`}>
              {isEnglish ? badge.labelEn : badge.label}
            </span>
            {isPinned && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold border border-indigo-200 bg-indigo-50 text-indigo-700 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200">
                {isEnglish ? 'Pinned' : '固定中'}
              </span>
            )}
            <h3 className="break-words font-bold">{node.name}</h3>
          </div>
          <div className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            {scientificName
              ? <span className="italic">{scientificName}</span>
              : <span className="opacity-70">{isEnglish ? 'Sci. name: unknown' : '学名: 不明'}</span>}
          </div>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-slate-600 dark:text-slate-300">
            <span>{isEnglish ? 'Links' : '接続'}: {degree}</span>
            {isPlant && <span>{isEnglish ? 'Users' : '利用種'}: {plantInsects.length}</span>}
            {!isPlant && <span>{isEnglish ? 'Host plants' : '食草'}: {hostPlants.length}</span>}
            {!isPlant && flowerPlants.length > 0 && (
              <span>{isEnglish ? 'Flower visits' : '訪花'}: {flowerPlants.length}</span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            className="grid h-11 w-11 -m-2 shrink-0 place-items-center rounded-lg text-slate-500 hover:text-slate-700 dark:text-slate-300 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            onClick={onClear}
            aria-label={isEnglish ? 'Clear selection' : '選択を解除'}
            title={isEnglish ? 'Clear' : '解除'}
          >
            ✕
          </button>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className={`min-h-11 px-3 py-2 rounded-lg text-sm font-semibold border shadow-sm ${
            isPinned
              ? 'border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100 dark:border-indigo-900/60 dark:bg-indigo-950/40 dark:text-indigo-200 dark:hover:bg-indigo-900/40'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-100 dark:hover:bg-slate-800'
          }`}
          onClick={onTogglePin}
        >
          {isPinned ? (isEnglish ? 'Unpin' : '固定解除') : (isEnglish ? 'Pin' : '固定する')}
        </button>
        {pinnedNodeCount > 1 && (
          <button
            type="button"
            className="px-3 py-2 rounded-lg text-[12px] font-semibold border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900/50 dark:text-slate-100 dark:hover:bg-slate-800"
            onClick={onUnpinAll}
          >
            {isEnglish ? 'Unpin all' : '全固定解除'}
          </button>
        )}
        <button
          type="button"
          className={`order-first min-h-11 px-3 py-2 rounded-lg text-sm font-semibold text-white shadow ${isPlant ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-sky-600 hover:bg-sky-700'}`}
          onClick={onOpenDetails}
        >
          {isEnglish ? 'View details →' : '詳細ページへ →'}
        </button>
      </div>
      <details key={node.id + ':' + isCompactPanel} open={!isCompactPanel} className="mt-3 border-t border-line pt-1">
        <summary className="cursor-pointer py-2 text-sm font-medium text-ink-muted">
          {isEnglish ? 'Related species' : '関係する種'}
        </summary>
        <div className="space-y-2">
          {isPlant ? (
            <RelatedSpecies
              heading={isEnglish ? 'Insects using this plant' : 'この植物を利用する昆虫'}
              items={plantInsects.map((name) => ({ name }))}
              chipClassName={PLAIN_CHIP}
              isEnglish={isEnglish}
              onSelect={(name) => onFocusName(name, 'insect')}
            />
          ) : (
            <div className="space-y-3">
              <RelatedSpecies
                heading={isEnglish ? 'Host plants' : '食草・寄主植物'}
                items={hostPlants}
                chipClassName={PLAIN_CHIP}
                isEnglish={isEnglish}
                onSelect={(name) => onFocusName(name, 'plant')}
              />
              <RelatedSpecies
                heading={isEnglish ? 'Flower visits' : '訪花'}
                items={flowerPlants}
                chipClassName={FLOWER_CHIP}
                isEnglish={isEnglish}
                onSelect={(name) => onFocusName(name, 'plant')}
              />
            </div>
          )}
        </div>
      </details>
    </div>
  );
}
