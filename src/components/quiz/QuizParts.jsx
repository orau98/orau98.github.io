// 出題・結果など、クイズの複数の画面で使う部品
import { Link } from 'react-router-dom';
import { buildInsectPath } from '../../utils/insectSlug';
import { buildPlantPath } from '../../utils/siteTaxonomy';

// キーボードの操作説明はPCだけに出す（スマホ幅と、指で操作するタブレットでは出さない）
export const KEYBOARD_HINT_CLASS = 'hidden sm:[@media(pointer:fine)]:block';

export const ProgressDots = ({ total, answered, currentIndex }) => (
  <div className="grid grid-cols-10 gap-1" aria-label={`${answered}/${total}`}>
    {Array.from({ length: total }, (_, index) => {
      const done = index < answered;
      const current = index === currentIndex;
      return (
        <span
          key={index}
          className={`h-2 rounded-full transition ${
            done
              ? 'bg-emerald-500'
              : current
                ? 'bg-amber-400'
                : 'bg-slate-300 dark:bg-slate-700'
          }`}
        />
      );
    })}
  </div>
);

export const Metric = ({ icon: Icon, label, value, tone = 'slate' }) => {
  const toneClasses = {
    slate: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
    emerald: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-200',
    amber: 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-200',
    blue: 'bg-blue-100 text-blue-800 dark:bg-blue-950/70 dark:text-blue-200',
    rose: 'bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-200',
  };
  return (
    <div className="min-w-0 rounded-lg bg-slate-100/80 p-3 dark:bg-slate-800/70">
      <div className="flex items-center gap-2">
        <span className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ${toneClasses[tone]}`}>
          <Icon className="h-4 w-4" />
        </span>
        <span className="min-w-0">
          <span className="block text-xs font-bold text-slate-600 dark:text-slate-300">{label}</span>
          <span className="block text-base font-bold leading-tight text-slate-950 dark:text-white">{value}</span>
        </span>
      </div>
    </div>
  );
};

export const QuizDetailLinks = ({ question, labels, locale }) => (
  <div className="mt-4 flex flex-wrap gap-2">
    {question.detailLinks?.insect && (
      <Link
        to={buildInsectPath(question.detailLinks.insect, locale)}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-emerald-500 hover:text-emerald-700 dark:border-slate-700 dark:text-slate-200 dark:hover:text-emerald-300"
      >
        {labels.openInsect}
      </Link>
    )}
    {question.detailLinks?.plantName && (
      <Link
        to={buildPlantPath(question.detailLinks.plantName, locale)}
        target="_blank"
        rel="noopener noreferrer"
        className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-700 transition hover:border-blue-500 hover:text-blue-700 dark:border-slate-700 dark:text-slate-200 dark:hover:text-blue-300"
      >
        {labels.openPlant}
      </Link>
    )}
  </div>
);
