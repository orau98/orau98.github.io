import { ArrowPathIcon, ArrowRightIcon, FireIcon, TrophyIcon } from '@heroicons/react/24/solid';
import { Link } from 'react-router-dom';
import { isEnglishLocale, localizePath } from '../../utils/locale';
import { getBestStreak } from '../../utils/quizProgress';
import { buildWeaknessItems, labelsFor, summarizeBest } from '../../utils/quizText';
import { Metric, ProgressDots, QuizDetailLinks } from './QuizParts';

const QuizResultScreen = ({
  locale,
  answers,
  total,
  best,
  isStarting,
  startStage,
  headingRef,
  onStart,
}) => {
  const isEnglish = isEnglishLocale(locale);
  const labels = labelsFor(isEnglish);
  const currentScore = answers.filter((answer) => answer.isCorrect).length;
  const bestStreakInSession = getBestStreak(answers);
  const missedAnswers = answers.filter((answer) => !answer.isCorrect);
  const gradeText = isEnglish
    ? `${currentScore}/${total} correct`
    : `${total}問中${currentScore}問正解`;
  const weakItems = buildWeaknessItems(missedAnswers, isEnglish);
  const topReviewAnswers = missedAnswers.slice(0, 3);
  return (
    <section className="mx-auto max-w-5xl px-4 py-6 md:px-8 md:py-10">
      <div className="overflow-hidden rounded-card border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="bg-slate-950 p-5 text-white sm:p-7">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-emerald-300">{labels.result}</p>
          <h1 ref={headingRef} tabIndex={-1} className="mt-3 text-4xl font-bold leading-tight tracking-normal sm:text-6xl">{gradeText}</h1>
          <div className="mt-5">
            <ProgressDots total={total} answered={total} currentIndex={total - 1} />
          </div>
        </div>

        <div className="grid gap-3 p-5 sm:grid-cols-3 sm:p-6">
          <Metric icon={FireIcon} label={labels.streak} value={bestStreakInSession} tone="amber" />
          <Metric icon={TrophyIcon} label={labels.best} value={summarizeBest(best, isEnglish)} tone="emerald" />
          <Metric icon={ArrowPathIcon} label={labels.reviewDue} value={missedAnswers.length} tone={missedAnswers.length ? 'rose' : 'slate'} />
        </div>

        <div className="border-t border-slate-200 px-5 py-4 dark:border-slate-800 sm:px-6">
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onStart}
              disabled={isStarting}
              className="flex items-center gap-2 rounded-lg bg-slate-950 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800 disabled:bg-slate-400 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200"
            >
              {isStarting ? (startStage ? labels.startStages[startStage] : labels.starting) : labels.nextSession}
              <ArrowRightIcon className="h-4 w-4" />
            </button>
            <Link
              to={localizePath('/', locale)}
              className="rounded-lg border border-slate-300 px-5 py-3 text-sm font-bold text-slate-700 transition hover:border-slate-500 dark:border-slate-700 dark:text-slate-200 dark:hover:border-slate-500"
            >
              {labels.home}
            </Link>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]">
        <div className="rounded-card border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-xl font-bold text-slate-950 dark:text-white">{labels.weakPoints}</h2>
          {weakItems.length === 0 ? (
            <p className="mt-3 text-slate-600 dark:text-slate-300">{labels.noWeakPoints}</p>
          ) : (
            <div className="mt-4 grid gap-2">
              {weakItems.map((item) => (
                <div key={item.label} className="flex items-center justify-between rounded-lg bg-slate-100 px-3 py-2 dark:bg-slate-800">
                  <span className="text-sm font-bold text-slate-700 dark:text-slate-200">{item.label}</span>
                  <span className="rounded-md bg-white px-2 py-1 text-xs font-bold text-slate-700 dark:bg-slate-950 dark:text-slate-200">
                    {item.count}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-card border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-xl font-bold text-slate-950 dark:text-white">{labels.reviewTop}</h2>
          {topReviewAnswers.length === 0 ? (
            <p className="mt-3 text-slate-600 dark:text-slate-300">{labels.noReview}</p>
          ) : (
            <div className="mt-4 grid gap-3">
              {topReviewAnswers.map((answer) => (
                <div key={`top-${answer.questionId}`} className="border-l-4 border-rose-400 pl-3">
                  <p className="text-sm font-bold text-slate-500 dark:text-slate-400">
                    {answer.question.prompt.title}
                  </p>
                  <p className="mt-1 text-base font-bold text-slate-950 dark:text-white">
                    {answer.correctLabel}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="mt-4 rounded-card border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-slate-950 dark:text-white">{labels.review}</h2>
          <span className="rounded-lg bg-slate-100 px-3 py-1 text-sm font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            {missedAnswers.length}/{total}
          </span>
        </div>
        {missedAnswers.length === 0 ? (
          <p className="mt-3 text-slate-600 dark:text-slate-300">{labels.noReview}</p>
        ) : (
          <div className="mt-4 grid gap-3">
            {missedAnswers.map((answer) => (
              <div key={answer.questionId} className="rounded-lg border border-slate-200 p-4 dark:border-slate-700">
                <p className="text-sm font-bold text-slate-500 dark:text-slate-400">
                  {answer.question.prompt.title}
                </p>
                <p className="mt-1 text-base font-bold text-slate-950 dark:text-white">
                  {isEnglish ? 'Correct answer:' : '正解:'} {answer.correctLabel}
                </p>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  {isEnglish ? 'Your answer:' : 'あなたの回答:'} {answer.selectedLabel}
                </p>
                <QuizDetailLinks question={answer.question} labels={labels} locale={locale} />
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default QuizResultScreen;
