import { ArrowRightIcon, CheckCircleIcon, XCircleIcon } from '@heroicons/react/24/solid';
import { isEnglishLocale } from '../../utils/locale';
import { DEFAULT_QUIZ_LENGTH, QUIZ_MODES, QUIZ_STYLES } from '../../utils/quiz';
import { labelsFor, modeLabels } from '../../utils/quizText';
import { formatScientificNameReact } from '../../utils/scientificNameFormatter.jsx';
import SourceCitation from '../ui/SourceCitation';
import { FeedbackPhotoPair, PromptMedia } from './QuizMedia';
import { KEYBOARD_HINT_CLASS, ProgressDots, QuizDetailLinks } from './QuizParts';

const optionNumbers = ['1', '2', '3', '4'];

const QuizQuestionScreen = ({
  locale,
  mode,
  quizStyle,
  question,
  total,
  currentIndex,
  answers,
  selectedOptionId,
  plantDetails,
  plantImageFilenames,
  headingRef,
  nextButtonRef,
  onAnswer,
  onNext,
}) => {
  const isEnglish = isEnglishLocale(locale);
  const labels = labelsFor(isEnglish);
  const modeLabel = modeLabels[isEnglish ? 'en' : 'ja'][mode];
  const isPhotoStyle = quizStyle === QUIZ_STYLES.PHOTO;
  const currentAnswer = answers[currentIndex] || null;
  const answeredCount = answers.filter(Boolean).length;
  const currentScore = answers.filter((answer) => answer.isCorrect).length;
  const currentStreak = answers.reduce((streak, answer) => (answer.isCorrect ? streak + 1 : 0), 0);
  const midpointMessage =
    selectedOptionId && currentIndex === 4
      ? labels.halfway
      : selectedOptionId && currentIndex === DEFAULT_QUIZ_LENGTH - 1
        ? labels.finish
        : '';
  const promptInstruction =
    mode === QUIZ_MODES.PLANT_TO_INSECT ? labels.plantPrompt : labels.insectPrompt;
  const correctAnswerLabel = question.explanation.correctLabel;
  const incorrectFeedback = isEnglish
    ? `${labels.incorrect}. The correct answer is ${correctAnswerLabel}.`
    : `${labels.incorrect}。正解は${correctAnswerLabel}です。`;
  const questionGridClass = isPhotoStyle
    ? 'grid gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(22rem,0.75fr)]'
    : 'grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]';
  return (
    // スマホでも写真・問題・4択が1画面に収まるよう、見出し帯と写真を小さくする。
    // 回答後の「次の問題」はスマホでは画面下に固定する（以前は選択肢の3・4番目と「次の問題」が画面外だった）
    <section className={`${isPhotoStyle ? 'mx-auto max-w-7xl' : 'mx-auto max-w-6xl'} px-3 py-2 md:px-8 md:py-7 ${selectedOptionId ? 'pb-28 lg:pb-7' : ''}`}>
      <div className="sticky top-0 z-20 -mx-3 mb-3 border-b border-slate-200 bg-slate-100/95 px-3 py-2 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 md:-mx-8 md:mb-4 md:px-8 md:py-3">
        <div className="mx-auto max-w-6xl">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 md:mb-3 md:gap-3">
            <div className="flex min-w-0 items-baseline gap-2 md:block">
              <h1 className="text-lg font-bold text-slate-950 dark:text-white md:order-2 md:mt-1 md:text-xl">
                {currentIndex + 1}/{total}
              </h1>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-600 dark:text-slate-300 md:order-1">
                {modeLabel}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5 text-xs font-bold md:gap-2 md:text-sm">
              <span className="rounded-lg bg-white px-2.5 py-1 text-slate-700 shadow-sm dark:bg-slate-900 dark:text-slate-200 md:px-3 md:py-1.5">
                {labels.score} {currentScore}/{answeredCount}
              </span>
              <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-amber-800 dark:bg-amber-950/60 dark:text-amber-200 md:px-3 md:py-1.5">
                {labels.streak} {currentStreak}
              </span>
              <span className="hidden rounded-lg bg-blue-100 px-3 py-1.5 text-blue-800 dark:bg-blue-950/60 dark:text-blue-200 md:inline">
                {selectedOptionId ? labels.stageCheck : labels.stageChoose}
              </span>
            </div>
          </div>
          <ProgressDots total={total} answered={answeredCount} currentIndex={currentIndex} />
        </div>
      </div>

      <div className={`${questionGridClass} gap-3`}>
        <PromptMedia
          question={question}
          plantDetails={plantDetails}
          plantImageFilenames={plantImageFilenames}
          isEnglish={isEnglish}
          variant={isPhotoStyle ? 'photo' : 'default'}
        />

        <div className="rounded-card border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-5">
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-emerald-700 dark:text-emerald-300">
            {promptInstruction}
          </p>
          <h2 ref={headingRef} tabIndex={-1} className="mt-1.5 text-xl font-bold leading-tight tracking-normal text-slate-950 dark:text-white sm:mt-3 sm:text-3xl">
            {question.prompt.title}
          </h2>
          {question.prompt.subtitle && (
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 sm:mt-2 sm:text-base">
              {question.prompt.type === 'insect'
                ? formatScientificNameReact(question.prompt.subtitle)
                : question.prompt.subtitle}
            </p>
          )}
          {question.prompt.family && (
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300 sm:mt-1 sm:text-sm">{question.prompt.family}</p>
          )}

          <div className="mt-3 grid gap-2 sm:mt-5 sm:gap-2.5" role="group" aria-label={labels.options}>
            {question.options.map((option, index) => {
              const isSelected = selectedOptionId === option.id;
              const isCorrect = Boolean(selectedOptionId && option.id === question.correctOptionId);
              const isWrong = Boolean(selectedOptionId && isSelected && !isCorrect);
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onAnswer(option.id)}
                  disabled={Boolean(selectedOptionId)}
                  className={`group flex min-h-[3.5rem] w-full items-center gap-3 rounded-lg border px-3 py-2 text-left transition sm:min-h-[4.35rem] sm:px-4 sm:py-3 ${
                    isCorrect
                      ? 'border-emerald-500 bg-emerald-50 text-emerald-950 dark:bg-emerald-950/50 dark:text-emerald-100'
                      : isWrong
                        ? 'border-rose-500 bg-rose-50 text-rose-950 dark:bg-rose-950/50 dark:text-rose-100'
                        : selectedOptionId
                          ? 'border-slate-200 bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-400'
                          : 'border-slate-200 bg-slate-50 text-slate-900 hover:border-slate-400 hover:bg-white dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-slate-500'
                  }`}
                >
                  <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg bg-white text-sm font-bold text-slate-700 shadow-sm dark:bg-slate-950 dark:text-slate-100 sm:h-9 sm:w-9">
                    {optionNumbers[index]}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-base font-bold sm:text-lg">
                      {option.label}
                    </span>
                    {option.subtitle && (
                      <span className="mt-0.5 block text-xs text-slate-600 dark:text-slate-300 sm:text-sm">
                        {option.type === 'insect' ? formatScientificNameReact(option.subtitle) : option.subtitle}
                      </span>
                    )}
                  </span>
                  {isCorrect && (
                    <>
                      <CheckCircleIcon aria-hidden="true" className="ml-auto h-6 w-6 flex-shrink-0 text-emerald-600 dark:text-emerald-300" />
                      <span className="sr-only">{labels.correct}</span>
                    </>
                  )}
                  {isWrong && (
                    <>
                      <XCircleIcon aria-hidden="true" className="ml-auto h-6 w-6 flex-shrink-0 text-rose-600 dark:text-rose-300" />
                      <span className="sr-only">{labels.incorrect}</span>
                    </>
                  )}
                </button>
              );
            })}
          </div>

          <p className="sr-only" role="status">
            {currentAnswer && (currentAnswer.isCorrect ? labels.correct : incorrectFeedback)}
          </p>
          <p className={`mt-3 text-xs text-slate-500 dark:text-slate-400 ${KEYBOARD_HINT_CLASS}`}>{labels.keyboard}</p>

          {selectedOptionId && (
            <div className="mt-5 border-t border-slate-200 pt-4 dark:border-slate-700">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  {question.explanation.sourceLabel && (
                    <SourceCitation
                      sources={question.explanation.sourceLabel}
                      isEnglish={isEnglish}
                      resolveLinks={false}
                    />
                  )}
                  {midpointMessage && (
                    <p className="mt-2 text-sm font-semibold text-amber-700 dark:text-amber-300">{midpointMessage}</p>
                  )}
                  <QuizDetailLinks question={question} labels={labels} locale={locale} />
                </div>
                <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-4px_16px_rgba(15,23,42,0.08)] backdrop-blur dark:border-slate-800 dark:bg-slate-950/95 lg:static lg:z-auto lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none dark:lg:bg-transparent">
                  <button
                    type="button"
                    ref={nextButtonRef}
                    onClick={onNext}
                    className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-slate-950 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 lg:min-h-[44px] lg:w-auto"
                  >
                    {labels.next}
                    <ArrowRightIcon className="h-4 w-4" />
                  </button>
                </div>
              </div>
              {isPhotoStyle && (
                <FeedbackPhotoPair
                  question={question}
                  plantDetails={plantDetails}
                  plantImageFilenames={plantImageFilenames}
                  isEnglish={isEnglish}
                  labels={labels}
                />
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

export default QuizQuestionScreen;
