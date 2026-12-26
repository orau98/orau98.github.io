import { ArrowPathIcon, BoltIcon, ChevronRightIcon, TrophyIcon } from '@heroicons/react/24/solid';
import { isEnglishLocale } from '../../utils/locale';
import { QUIZ_LEVELS, QUIZ_MODES, QUIZ_STYLES } from '../../utils/quiz';
import { labelsFor, modeLabels, summarizeBest } from '../../utils/quizText';
import { KEYBOARD_HINT_CLASS, Metric } from './QuizParts';

const ModeButton = ({ active, children, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`rounded-lg border px-3 py-2.5 text-sm font-bold transition ${
      active
        ? 'border-slate-900 bg-slate-900 text-white shadow-md dark:border-white dark:bg-white dark:text-slate-950'
        : 'border-slate-300 bg-white text-slate-700 hover:border-emerald-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200'
    }`}
  >
    {children}
  </button>
);

const QuizStartScreen = ({
  locale,
  hasData,
  isStarting,
  startStage,
  startFailed,
  onStart,
  best,
  reviewCount,
  showFocusedNotice,
  mode,
  quizLevel,
  quizStyle,
  onModeChange,
  onLevelChange,
  onStyleChange,
}) => {
  const isEnglish = isEnglishLocale(locale);
  const labels = labelsFor(isEnglish);
  const startingLabel = startStage ? labels.startStages[startStage] : labels.starting;
  return (
    <section className="mx-auto max-w-3xl px-4 py-5 md:px-8 md:py-8">
      <section className="rounded-card border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
              {labels.session}
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-950 dark:text-white">{labels.today}</h1>
            <p className="mt-2 max-w-2xl text-sm font-semibold leading-6 text-slate-600 dark:text-slate-300">
              {labels.todayLead}
            </p>
          </div>
          <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-200">
            <BoltIcon className="h-5 w-5" />
          </span>
        </div>

        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <Metric icon={TrophyIcon} label={labels.best} value={summarizeBest(best, isEnglish)} tone="amber" />
          <Metric icon={ArrowPathIcon} label={labels.reviewDue} value={reviewCount} tone={reviewCount ? 'rose' : 'slate'} />
        </div>

        {showFocusedNotice && (
          <p className="mt-4 inline-flex rounded-lg bg-blue-100 px-3 py-1.5 text-sm font-bold text-blue-800 dark:bg-blue-950/60 dark:text-blue-200">
            {labels.focused}
          </p>
        )}

        <div className="mt-5">
          <button
            type="button"
            onClick={onStart}
            disabled={!hasData || isStarting}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-slate-950 px-5 py-4 text-base font-bold text-white shadow-lg shadow-slate-900/15 transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200"
          >
            {!hasData ? labels.loading : isStarting ? startingLabel : labels.start}
            {hasData && !isStarting && <ChevronRightIcon className="h-5 w-5" />}
          </button>
          {isStarting && (
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800" aria-label={startingLabel}>
              <div className={`h-full rounded-full bg-emerald-500 transition-all duration-300 ${
                startStage === 'images' ? 'w-1/3' : 'w-2/3'
              }`}
              />
            </div>
          )}
          {!hasData && (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">{labels.notReady}</p>
          )}
          {startFailed && !isStarting && (
            <p role="alert" className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-800 dark:border-rose-800/60 dark:bg-rose-950/40 dark:text-rose-200">
              {labels.startFailed}
            </p>
          )}
          <p className={`mt-3 text-xs font-semibold text-slate-500 dark:text-slate-400 ${KEYBOARD_HINT_CLASS}`}>{labels.keyboard}</p>
        </div>

        <div className="mt-5 border-t border-slate-200 pt-5 dark:border-slate-800">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
            {labels.settings}
          </p>
          <div className="mt-3 grid gap-3 md:grid-cols-3">
            <div>
              <p className="mb-2 text-sm font-bold text-slate-700 dark:text-slate-200">{labels.level}</p>
              <div className="grid grid-cols-2 gap-2">
                <ModeButton active={quizLevel === QUIZ_LEVELS.BEGINNER} onClick={() => onLevelChange(QUIZ_LEVELS.BEGINNER)}>
                  {labels.beginnerLevel}
                </ModeButton>
                <ModeButton active={quizLevel === QUIZ_LEVELS.STANDARD} onClick={() => onLevelChange(QUIZ_LEVELS.STANDARD)}>
                  {labels.standardLevel}
                </ModeButton>
              </div>
              <p className="mt-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                {quizLevel === QUIZ_LEVELS.BEGINNER ? labels.beginnerLevelDesc : labels.standardLevelDesc}
              </p>
            </div>
            <div>
              <p className="mb-2 text-sm font-bold text-slate-700 dark:text-slate-200">{labels.mode}</p>
              <div className="grid grid-cols-2 gap-2">
                <ModeButton active={mode === QUIZ_MODES.INSECT_TO_PLANT} onClick={() => onModeChange(QUIZ_MODES.INSECT_TO_PLANT)}>
                  {modeLabels[isEnglish ? 'en' : 'ja'][QUIZ_MODES.INSECT_TO_PLANT]}
                </ModeButton>
                <ModeButton active={mode === QUIZ_MODES.PLANT_TO_INSECT} onClick={() => onModeChange(QUIZ_MODES.PLANT_TO_INSECT)}>
                  {modeLabels[isEnglish ? 'en' : 'ja'][QUIZ_MODES.PLANT_TO_INSECT]}
                </ModeButton>
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm font-bold text-slate-700 dark:text-slate-200">{labels.style}</p>
              <div className="grid grid-cols-2 gap-2">
                <ModeButton active={quizStyle === QUIZ_STYLES.GUIDED} onClick={() => onStyleChange(QUIZ_STYLES.GUIDED)}>
                  {labels.guidedStyle}
                </ModeButton>
                <ModeButton active={quizStyle === QUIZ_STYLES.PHOTO} onClick={() => onStyleChange(QUIZ_STYLES.PHOTO)}>
                  {labels.photoStyle}
                </ModeButton>
              </div>
              <p className="mt-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
                {quizStyle === QUIZ_STYLES.PHOTO ? labels.photoStyleDesc : labels.guidedStyleDesc}
              </p>
            </div>
          </div>
        </div>
      </section>
    </section>
  );
};

export default QuizStartScreen;
