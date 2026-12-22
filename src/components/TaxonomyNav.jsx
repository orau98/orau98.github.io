import { Link } from 'react-router-dom';

/**
 * 詳細ページ上部の分類（目 › 科 › 属）。昆虫・植物の両ページで使う。
 * items: { key, label, to, linkLabel, referenceLabel, referenceClassName, italic, displayClassName }
 * 行き先（to）のない階級は文字だけで示す。
 */
export default function TaxonomyNav({ items, label }) {
  if (items.length === 0) return null;
  return (
    <nav aria-label={label} className="min-w-0">
      <ol className="flex flex-wrap items-center gap-x-2">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          const text = (
            <>
              {item.italic ? <i>{item.label}</i> : item.label}
              {item.referenceLabel && (
                <span className={`break-words text-xs font-normal text-slate-600 dark:text-slate-300 ${item.referenceClassName || ''}`}>
                  {item.referenceLabel}
                </span>
              )}
            </>
          );
          return (
            // 末尾の階級は狭い画面でも隠さない（区切りの › だけが残るのを防ぐ）
            <li key={item.key} className={`${(!isLast && item.displayClassName) || 'flex'} max-w-full items-center gap-2 [overflow-wrap:anywhere] ${isLast ? '' : 'after:size-1.5 after:shrink-0 after:rotate-45 after:border-r after:border-t after:border-slate-500 dark:after:border-slate-400'}`}>
              {item.to ? (
                <Link
                  to={item.to}
                  aria-label={item.linkLabel}
                  className="inline-flex min-h-11 min-w-0 flex-wrap items-center gap-x-1.5 rounded-md px-1 py-1 text-sm font-semibold text-blue-800 underline underline-offset-4 hover:text-blue-950 dark:text-blue-300 dark:hover:text-blue-200"
                >
                  {text}
                </Link>
              ) : (
                <span className="inline-flex min-h-11 min-w-0 flex-wrap items-center gap-x-1.5 px-1 py-1 text-sm text-slate-700 dark:text-slate-200">
                  {text}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
