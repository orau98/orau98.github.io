// 昆虫の食草欄と、植物から見た関連昆虫欄の共通見出し。
export default function RelationshipHeader({ children, countLabel }) {
  return (
    <div className="p-4 bg-emerald-500/10 dark:bg-emerald-500/20 border-b border-emerald-200/30 dark:border-emerald-700/30">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <div className="p-2 bg-emerald-500 rounded-lg">
          <svg aria-hidden="true" className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
            <path d="M17,8C8,10 5.9,16.17 3.82,21.34L5.71,22L6.66,19.7C7.14,19.87 7.64,20 8,20C19,20 22,3 22,3C21,5 14,5.25 9,6.25C4,7.25 2,11.5 2,13.5C2,15.5 3.75,17.25 3.75,17.25C7,8 17,8 17,8Z"/>
          </svg>
        </div>
        <h2 className="text-xl font-bold text-emerald-600 dark:text-emerald-400">
          {children}
        </h2>
        {countLabel && (
          <span className="flex-1 whitespace-nowrap text-right text-xs tabular-nums text-ink-muted">{countLabel}</span>
        )}
      </div>
    </div>
  );
}
