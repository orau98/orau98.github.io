import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import QuizQuestionScreen from './components/quiz/QuizQuestionScreen';
import QuizResultScreen from './components/quiz/QuizResultScreen';
import QuizStartScreen from './components/quiz/QuizStartScreen';
import useSeoMeta from './hooks/useSeoMeta';
import { loadInsectImageIndexes, getCachedInsectImageIndexes } from './services/imageIndex';
import usePlantImageFilenames from './hooks/usePlantImageFilenames';
import {
  DEFAULT_QUIZ_LENGTH,
  QUIZ_MODES,
  QUIZ_LEVELS,
  QUIZ_STYLES,
  buildQuizQuestions,
  normalizeQuizLevel,
  getQuizHostPlantRecords,
  isCorrectAnswer,
  normalizePlantNameForQuiz,
  normalizeQuizMode,
  normalizeQuizStyle,
} from './utils/quiz';
import { getDueReviewEntries, loadQuizBest, saveQuizSession } from './utils/quizProgress';
import { isEnglishLocale, localizePath } from './utils/locale';
import { absUrl } from './utils/origin';

const EMPTY_INSECT_IMAGE_INDEX = Object.freeze({ names: new Set(), exts: {}, ready: false });

const normalizeInsectImageIndex = ({ names, exts } = {}, ready = true) => ({
  // サービス側のSetは読み取り専用の共有参照としてそのまま使う（コピーしない）
  names: names instanceof Set ? names : new Set(names || []),
  exts: exts || {},
  ready,
});

// クイズ1回分の進行（設定・出題・回答・保存）を受け持つ。見た目は components/quiz/ の3つの画面に任せる
const QuizPage = ({
  moths = [],
  butterflies = [],
  plantDetails = {},
  locale = 'ja',
}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const isEnglish = isEnglishLocale(locale);
  const mode = normalizeQuizMode(searchParams.get('mode'));
  const quizStyle = normalizeQuizStyle(searchParams.get('style'));
  const quizLevel = normalizeQuizLevel(searchParams.get('level'));
  const focusedInsectKey = searchParams.get('focusInsect') || '';
  const focusedPlantKey = searchParams.get('focusPlant') || '';
  const plantImageFilenames = usePlantImageFilenames();
  // ロード済みキャッシュがあれば同期初期化し、出題準備の待ちを省く
  const [insectImageIndex, setInsectImageIndex] = useState(() => {
    const cached = getCachedInsectImageIndexes();
    return cached ? normalizeInsectImageIndex(cached) : EMPTY_INSECT_IMAGE_INDEX;
  });
  const [questions, setQuestions] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [selectedOptionId, setSelectedOptionId] = useState('');
  // 回答すると選択肢がdisabledになりフォーカスがbodyへ落ちるため、「次へ」ボタンへ移す
  const nextButtonRef = useRef(null);
  const questionHeadingRef = useRef(null);
  const resultHeadingRef = useRef(null);
  useEffect(() => {
    if (selectedOptionId && nextButtonRef.current) {
      nextButtonRef.current.focus({ preventScroll: true });
    }
  }, [selectedOptionId]);
  const [isStarting, setIsStarting] = useState(false);
  const [startStage, setStartStage] = useState('');
  // 出題を作れなかった時に「押しても何も起きない」状態にせず理由を表示する
  const [startFailed, setStartFailed] = useState(false);
  // null = セッション未生成、true/false = 直近セッションに優先問題が含まれたか
  const [priorityIncluded, setPriorityIncluded] = useState(null);
  const [reviewRevision, setReviewRevision] = useState(0);
  const [best, setBest] = useState(() => loadQuizBest(locale, mode));

  useSeoMeta({
    title: isEnglish
      ? 'Four-Choice Host Plant Quiz | Insects and Host Plants of Japan'
      : '昆虫と食草の4択図鑑 | 昆虫植物図鑑',
    description: isEnglish
      ? 'A ten-question quiz for learning moth and butterfly host plant links in Japan.'
      : '蛾・蝶と幼虫食草のつながりを4択で学ぶ10問クイズです。',
    // 静的シェル（postbuild-cleanup.mjs）と sitemap は末尾スラッシュ付き
    // /quiz/ を正規URLにしている。localizePath は末尾スラッシュを除去するため
    // ここで付け直し、クライアント側 canonical も同じ形に揃える。
    url: absUrl(`${localizePath('/quiz', locale)}/`),
    siteName: isEnglish ? 'Insects and Host Plants of Japan' : '昆虫植物図鑑',
    htmlLang: isEnglish ? 'en' : 'ja',
  });

  useEffect(() => {
    if (searchParams.get('mode') && searchParams.get('mode') !== mode) {
      const next = new URLSearchParams(searchParams);
      next.set('mode', mode);
      setSearchParams(next, { replace: true });
    }
    if (searchParams.get('style') && searchParams.get('style') !== quizStyle) {
      const next = new URLSearchParams(searchParams);
      next.set('style', quizStyle);
      setSearchParams(next, { replace: true });
    }
  }, [mode, quizStyle, searchParams, setSearchParams]);

  useEffect(() => {
    setBest(loadQuizBest(locale, mode));
  }, [locale, mode]);

  useEffect(() => {
    let cancelled = false;
    loadInsectImageIndexes()
      .then((index) => {
        if (!cancelled) {
          setInsectImageIndex((prev) =>
            prev.ready && prev.names === index?.names && prev.exts === index?.exts
              ? prev
              : normalizeInsectImageIndex(index),
          );
        }
      })
      .catch(() => {
        if (!cancelled) setInsectImageIndex((prev) => (prev.ready ? prev : normalizeInsectImageIndex({}, true)));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const hasData = (moths?.length || 0) + (butterflies?.length || 0) > 0;
  const isResult = questions.length > 0 && currentIndex >= questions.length;
  const currentQuestion = questions[currentIndex] || null;
  const currentQuestionId = currentQuestion?.id;
  // 開始・次問・結果表示時に消えた操作ボタンから新しい見出しへ移す。
  useEffect(() => {
    const heading = isResult ? resultHeadingRef.current : questionHeadingRef.current;
    heading?.focus();
  }, [currentQuestionId, currentIndex, isResult]);
  const dueReviewEntries = useMemo(
    () => getDueReviewEntries(locale, mode, Date.now() + reviewRevision * 0),
    [locale, mode, reviewRevision],
  );
  const reviewCount = useMemo(() => {
    return dueReviewEntries.length;
  }, [dueReviewEntries.length]);
  const prioritySubjectKeys = useMemo(() => {
    if (mode === QUIZ_MODES.PLANT_TO_INSECT && focusedPlantKey) {
      const normalizedPlantKey = normalizePlantNameForQuiz(focusedPlantKey);
      return normalizedPlantKey ? [normalizedPlantKey] : [];
    }
    if (mode === QUIZ_MODES.INSECT_TO_PLANT && focusedInsectKey) return [focusedInsectKey];
    return [];
  }, [focusedInsectKey, focusedPlantKey, mode]);
  const hasPriorityCandidates = useMemo(() => {
    if (prioritySubjectKeys.length === 0) return false;
    const prioritySet = new Set(prioritySubjectKeys);
    const candidateInsects = [...(moths || []), ...(butterflies || [])].filter(
      (item) => item && (item.type === 'moth' || item.type === 'butterfly'),
    );
    if (mode === QUIZ_MODES.PLANT_TO_INSECT) {
      return candidateInsects.some((item) =>
        getQuizHostPlantRecords(item).some((record) => prioritySet.has(record.name)),
      );
    }
    return candidateInsects.some(
      (item) =>
        prioritySet.has(item.id || item.name) &&
        getQuizHostPlantRecords(item).length > 0,
    );
  }, [butterflies, mode, moths, prioritySubjectKeys]);

  // 設定を変えたときに開始前の状態へ戻す。startSession では使わない:
  // 前回の10問に優先出題が入らず消した案内（priorityIncluded が false）が、次の準備中にまた出てしまう
  const resetSession = useCallback(() => {
    setQuestions([]);
    setCurrentIndex(0);
    setAnswers([]);
    setSelectedOptionId('');
    setPriorityIncluded(null);
    setStartFailed(false);
  }, []);

  const setMode = useCallback((nextMode) => {
    const normalized = normalizeQuizMode(nextMode);
    const next = new URLSearchParams(searchParams);
    next.set('mode', normalized);
    setSearchParams(next, { replace: true });
    resetSession();
  }, [resetSession, searchParams, setSearchParams]);

  const setQuizLevel = useCallback((nextLevel) => {
    const normalized = normalizeQuizLevel(nextLevel);
    const next = new URLSearchParams(searchParams);
    if (normalized === QUIZ_LEVELS.STANDARD) next.delete('level');
    else next.set('level', normalized);
    setSearchParams(next, { replace: true });
    resetSession();
  }, [resetSession, searchParams, setSearchParams]);

  const setQuizStyle = useCallback((nextStyle) => {
    const normalized = normalizeQuizStyle(nextStyle);
    const next = new URLSearchParams(searchParams);
    if (normalized === QUIZ_STYLES.GUIDED) {
      next.delete('style');
    } else {
      next.set('style', normalized);
    }
    setSearchParams(next, { replace: true });
    resetSession();
  }, [resetSession, searchParams, setSearchParams]);

  const startSession = useCallback(() => {
    if (!hasData || isStarting) return;
    setIsStarting(true);
    setStartFailed(false);
    setQuestions([]);
    setCurrentIndex(0);
    setAnswers([]);
    setSelectedOptionId('');
    setStartStage('questions');

    const prepareSession = async () => {
      try {
        let imageIndexForSession = insectImageIndex;
        if (!imageIndexForSession.ready) {
          setStartStage('images');
          try {
            const loadedIndex = normalizeInsectImageIndex(await loadInsectImageIndexes());
            imageIndexForSession = loadedIndex;
            setInsectImageIndex(loadedIndex);
          } catch {
            imageIndexForSession = normalizeInsectImageIndex({}, true);
            setInsectImageIndex(imageIndexForSession);
          }
        }
        setStartStage('questions');
        const reviewKeys = getDueReviewEntries(locale, mode).map((entry) => entry.key);
        const seed = `${mode}:${Date.now()}:${Math.random().toString(16).slice(2)}`;
        const nextQuestions = buildQuizQuestions({
          moths,
          butterflies,
          plantDetails,
          insectImageNames: imageIndexForSession.names,
          insectImageExtensions: imageIndexForSession.exts,
          mode,
          questionCount: DEFAULT_QUIZ_LENGTH,
          seed,
          reviewKeys,
          prioritySubjectKeys,
          level: quizLevel,
        });
        setQuestions(nextQuestions);
        setStartFailed(nextQuestions.length === 0);
        setPriorityIncluded(
          prioritySubjectKeys.length > 0
            ? nextQuestions.some((question) => question.isPriority)
            : null,
        );
      } catch (error) {
        console.error('Failed to prepare quiz session', error);
        setQuestions([]);
        setStartFailed(true);
        setPriorityIncluded(null);
      } finally {
        setIsStarting(false);
        setStartStage('');
      }
    };

    if (typeof window !== 'undefined' && typeof window.setTimeout === 'function') {
      window.setTimeout(() => {
        void prepareSession();
      }, 0);
      return;
    }
    void prepareSession();
  }, [butterflies, hasData, insectImageIndex, isStarting, locale, mode, moths, plantDetails, prioritySubjectKeys, quizLevel]);

  const persistSession = useCallback((nextAnswers) => {
    setBest(saveQuizSession({ locale, mode, answers: nextAnswers }));
    setReviewRevision((value) => value + 1);
  }, [locale, mode]);

  const answerQuestion = useCallback((optionId) => {
    if (!currentQuestion || selectedOptionId) return;
    const option = currentQuestion.options.find((item) => item.id === optionId);
    if (!option) return;
    const isCorrect = isCorrectAnswer(currentQuestion, optionId);
    const correctOption = currentQuestion.options.find((item) => item.id === currentQuestion.correctOptionId);
    const answer = {
      questionId: currentQuestion.id,
      reviewKey: currentQuestion.reviewKey,
      selectedOptionId: optionId,
      selectedLabel: option.label,
      selectedOption: option,
      correctOptionId: currentQuestion.correctOptionId,
      correctLabel: correctOption?.label || '',
      correctOption,
      isCorrect,
      question: currentQuestion,
    };
    setSelectedOptionId(optionId);
    setAnswers((prev) => {
      const next = [...prev];
      next[currentIndex] = answer;
      return next;
    });
  }, [currentIndex, currentQuestion, selectedOptionId]);

  const nextQuestion = useCallback(() => {
    if (!currentQuestion || !selectedOptionId) return;
    const nextAnswers = answers.filter(Boolean);
    if (currentIndex + 1 >= questions.length) {
      persistSession(nextAnswers);
      setCurrentIndex(questions.length);
      setSelectedOptionId('');
      return;
    }
    setCurrentIndex((index) => index + 1);
    setSelectedOptionId('');
  }, [answers, currentIndex, currentQuestion, persistSession, questions.length, selectedOptionId]);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (!currentQuestion || isResult) return;
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      const targetTag = event.target?.tagName;
      if (targetTag === 'INPUT' || targetTag === 'TEXTAREA' || event.target?.isContentEditable) return;
      if (!selectedOptionId && /^[1-4]$/.test(event.key)) {
        const option = currentQuestion.options[Number(event.key) - 1];
        if (option) {
          event.preventDefault();
          answerQuestion(option.id);
        }
      }
      if (selectedOptionId && event.key === 'Enter') {
        // ネイティブなリンク・ボタンのEnter操作を横取りしない。
        if (event.target?.closest?.('a[href], button, select, summary, [role="button"], [role="link"]')) return;
        event.preventDefault();
        nextQuestion();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [answerQuestion, currentQuestion, isResult, nextQuestion, selectedOptionId]);

  return (
    <div className="min-h-screen text-slate-900 dark:text-slate-100">
      {questions.length === 0 && (
        <QuizStartScreen
          locale={locale}
          hasData={hasData}
          isStarting={isStarting}
          startStage={startStage}
          startFailed={startFailed}
          onStart={startSession}
          best={best}
          reviewCount={reviewCount}
          showFocusedNotice={prioritySubjectKeys.length > 0 && hasPriorityCandidates && priorityIncluded !== false}
          mode={mode}
          quizLevel={quizLevel}
          quizStyle={quizStyle}
          onModeChange={setMode}
          onLevelChange={setQuizLevel}
          onStyleChange={setQuizStyle}
        />
      )}
      {questions.length > 0 && !isResult && currentQuestion && (
        <QuizQuestionScreen
          locale={locale}
          mode={mode}
          quizStyle={quizStyle}
          question={currentQuestion}
          total={questions.length}
          currentIndex={currentIndex}
          answers={answers}
          selectedOptionId={selectedOptionId}
          plantDetails={plantDetails}
          plantImageFilenames={plantImageFilenames}
          headingRef={questionHeadingRef}
          nextButtonRef={nextButtonRef}
          onAnswer={answerQuestion}
          onNext={nextQuestion}
        />
      )}
      {isResult && (
        <QuizResultScreen
          locale={locale}
          answers={answers}
          total={questions.length}
          best={best}
          isStarting={isStarting}
          startStage={startStage}
          headingRef={resultHeadingRef}
          onStart={startSession}
        />
      )}
    </div>
  );
};

export default QuizPage;
