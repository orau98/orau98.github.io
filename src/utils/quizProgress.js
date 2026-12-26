// クイズの自己ベストと復習予定を localStorage に残す。
// 間違えた問題はすぐ復習に出し、正解が続くほど次に出すまでの日数を延ばす。
const REVIEW_LIMIT = 48;
const DAY_MS = 24 * 60 * 60 * 1000;

const getBestStorageKey = (locale, mode) => `ihpe-quiz-best:v1:${locale}:${mode}`;
const getReviewStorageKey = (locale, mode) => `ihpe-quiz-review:v1:${locale}:${mode}`;

const safeReadJson = (key, fallback) => {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const safeWriteJson = (key, value) => {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};

export const loadQuizBest = (locale, mode) => safeReadJson(getBestStorageKey(locale, mode), {
  score: 0,
  bestStreak: 0,
  plays: 0,
});

const normalizeReviewEntries = (entries = []) => (
  Array.isArray(entries)
    ? entries
        .filter((entry) => entry?.key)
        .map((entry) => {
          const misses = Number(entry.misses || 0);
          const lastSeen = Number(entry.lastSeen || 0);
          const intervalDays = Math.max(0, Number(entry.intervalDays || 0));
          const legacyDueAt = misses > 0 ? lastSeen : lastSeen + DAY_MS;
          return {
            key: entry.key,
            misses,
            correct: Number(entry.correct || 0),
            intervalDays,
            dueAt: Number(entry.dueAt || legacyDueAt || 0),
            lastSeen,
            lastResult: entry.lastResult || (misses > 0 ? 'missed' : 'correct'),
          };
        })
    : []
);

export const getDueReviewEntries = (locale, mode, now = Date.now()) =>
  normalizeReviewEntries(safeReadJson(getReviewStorageKey(locale, mode), []))
    .filter((entry) => entry.dueAt <= now)
    .sort((a, b) => a.dueAt - b.dueAt || b.misses - a.misses || a.lastSeen - b.lastSeen);

const updateReviewEntries = ({ previous = [], answers = [] }) => {
  const map = new Map(
    normalizeReviewEntries(previous)
      .map((entry) => [entry.key, entry]),
  );
  const now = Date.now();

  answers.forEach((answer) => {
    if (!answer?.reviewKey) return;
    const current = map.get(answer.reviewKey) || {
      key: answer.reviewKey,
      misses: 0,
      correct: 0,
      intervalDays: 0,
      dueAt: now,
      lastSeen: 0,
      lastResult: '',
    };
    if (answer.isCorrect) {
      const nextIntervalDays = current.lastResult === 'missed'
        ? 1
        : Math.min(30, Math.max(1, Math.round((current.intervalDays || 0.5) * 2)));
      map.set(answer.reviewKey, {
        ...current,
        correct: current.correct + 1,
        intervalDays: nextIntervalDays,
        dueAt: now + nextIntervalDays * DAY_MS,
        lastSeen: now,
        lastResult: 'correct',
      });
      return;
    }
    map.set(answer.reviewKey, {
      ...current,
      key: answer.reviewKey,
      misses: current.misses + 1,
      correct: 0,
      intervalDays: 0,
      dueAt: now,
      lastSeen: now,
      lastResult: 'missed',
    });
  });

  return Array.from(map.values())
    .sort((a, b) => a.dueAt - b.dueAt || b.misses - a.misses || b.lastSeen - a.lastSeen)
    .slice(0, REVIEW_LIMIT);
};

export const getBestStreak = (answers) => answers.reduce(
  (state, answer) => {
    const running = answer.isCorrect ? state.running + 1 : 0;
    return { running, best: Math.max(state.best, running) };
  },
  { running: 0, best: 0 },
).best;

// 1回分の回答を自己ベストと復習予定に反映し、新しい自己ベストを返す
export const saveQuizSession = ({ locale, mode, answers }) => {
  const score = answers.filter((answer) => answer.isCorrect).length;
  const bestStreak = getBestStreak(answers);
  const previousBest = loadQuizBest(locale, mode);
  const nextBest = {
    score: Math.max(Number(previousBest.score || 0), score),
    bestStreak: Math.max(Number(previousBest.bestStreak || 0), bestStreak),
    plays: Number(previousBest.plays || 0) + 1,
    updatedAt: Date.now(),
  };
  safeWriteJson(getBestStorageKey(locale, mode), nextBest);

  const reviewKey = getReviewStorageKey(locale, mode);
  const previousReview = safeReadJson(reviewKey, []);
  safeWriteJson(reviewKey, updateReviewEntries({ previous: previousReview, answers }));
  return nextBest;
};
