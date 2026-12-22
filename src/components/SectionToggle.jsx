/** 地図・関係図の欄を開閉するボタン（hooks/useSectionDisclosure と組で使う）。label は [開く, 閉じる] */
export default function SectionToggle({ isOpen, onToggle, controls, label }) {
  return (
    <button
      type="button"
      aria-expanded={isOpen}
      aria-controls={controls}
      onClick={onToggle}
      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
    >
      {label[isOpen ? 1 : 0]}
      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true" className={`h-4 w-4 ${isOpen ? 'rotate-180' : ''}`}>
        <path d="m5 8 5 5 5-5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
