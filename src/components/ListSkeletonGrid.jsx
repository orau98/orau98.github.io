// 一覧の列数と間隔（カード表示の一覧と、データを待つ間の骨組みで共通）
export const LIST_GRID_CLASS = 'grid grid-cols-2 gap-2.5 sm:gap-4 md:grid-cols-3 lg:grid-cols-4';

/**
 * 一覧のデータを待つ間の骨組み（昆虫・植物の一覧で共通）。
 * label を渡すと、読み込み中であることを読み上げで伝える。
 */
export default function ListSkeletonGrid({ label = '' }) {
  const isAnnounced = Boolean(label);
  return (
    <div
      className={LIST_GRID_CLASS}
      role={isAnnounced ? 'status' : undefined}
      aria-live={isAnnounced ? 'polite' : undefined}
      aria-busy={isAnnounced ? 'true' : undefined}
    >
      {isAnnounced && <span className="sr-only">{label}</span>}
      {Array.from({ length: 12 }).map((_, i) => (
        <div
          key={`skeleton-${i}`}
          aria-hidden={isAnnounced ? 'true' : undefined}
          className="rounded-xl bg-white/80 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/50 overflow-hidden shadow-md animate-pulse"
        >
          <div className="aspect-[4/3] bg-slate-200/70 dark:bg-slate-700/60" />
          <div className="p-4 space-y-3">
            <div className="h-4 w-3/4 bg-slate-200/70 dark:bg-slate-700/60 rounded-md" />
            <div className="h-3 w-1/2 bg-slate-200/60 dark:bg-slate-700/50 rounded-md" />
            <div className="h-3 w-2/3 bg-slate-200/60 dark:bg-slate-700/50 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}
