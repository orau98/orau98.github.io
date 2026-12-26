import assert from 'node:assert/strict';
import test from 'node:test';

import {
  getBestStreak,
  getDueReviewEntries,
  loadQuizBest,
  saveQuizSession,
} from '../src/utils/quizProgress.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 3, 1);
const MODE = 'insect-to-plant';
// 公開済みの保存形式。変えると、利用者の手元に残っている記録を読めなくなる
const BEST_KEY = 'ihpe-quiz-best:v1:ja:insect-to-plant';
const REVIEW_KEY = 'ihpe-quiz-review:v1:ja:insect-to-plant';
const NEVER_PLAYED = { score: 0, bestStreak: 0, plays: 0 };

const right = (reviewKey) => ({ reviewKey, isCorrect: true });
const wrong = (reviewKey) => ({ reviewKey, isCorrect: false });
const save = (answers) => saveQuizSession({ locale: 'ja', mode: MODE, answers });

// 保存領域と現在時刻（NOW）を差し替える。入出力は保存されている文字列のまま扱う
const stubStorage = (t, initial = {}) => {
  const values = new Map(Object.entries(initial));
  const previousWindow = globalThis.window;
  globalThis.window = {
    localStorage: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
    },
  };
  t.after(() => {
    globalThis.window = previousWindow;
  });
  t.mock.timers.enable({ apis: ['Date'], now: NOW });
  return { read: (key) => JSON.parse(values.get(key)) };
};

test('間違えた問題はすぐ復習に出し、正解が続くと間隔を倍にして30日で止める', (t) => {
  const storage = stubStorage(t);
  const reviewAfter = (answer) => {
    save([answer]);
    return storage.read(REVIEW_KEY)[0];
  };

  const missed = reviewAfter(wrong('種A'));
  assert.deepEqual(missed, {
    key: '種A', misses: 1, correct: 0, intervalDays: 0, dueAt: NOW, lastSeen: NOW, lastResult: 'missed',
  });

  const intervals = Array.from({ length: 7 }, () => {
    const entry = reviewAfter(right('種A'));
    assert.equal(entry.dueAt, NOW + entry.intervalDays * DAY_MS);
    return entry.intervalDays;
  });
  assert.deepEqual(intervals, [1, 2, 4, 8, 16, 30, 30]);

  const missedAgain = reviewAfter(wrong('種A'));
  assert.equal(missedAgain.misses, 2);
  assert.equal(missedAgain.correct, 0);
  assert.equal(reviewAfter(right('種A')).intervalDays, 1);
});

test('復習の予定は期限の早い48件だけを残す', (t) => {
  const previous = Array.from({ length: 50 }, (_, index) => ({
    key: `種${index}`, misses: 1, dueAt: NOW - index * DAY_MS, lastSeen: NOW - index * DAY_MS,
  }));
  const storage = stubStorage(t, { [REVIEW_KEY]: JSON.stringify(previous) });
  save([right('初めて正解した種')]);

  const keys = storage.read(REVIEW_KEY).map((entry) => entry.key);
  assert.equal(keys.length, 48);
  assert.equal(keys[0], '種49');
  assert.equal(keys.at(-1), '種2');
});

test('期限の来た復習だけを、期限の早い順・間違いの多い順に返す', (t) => {
  stubStorage(t, {
    [REVIEW_KEY]: JSON.stringify([
      { key: 'まだ先', dueAt: NOW + 1, lastSeen: 1 },
      { key: '間違い1回', misses: 1, dueAt: NOW, lastSeen: 1 },
      { key: '間違い3回', misses: 3, dueAt: NOW, lastSeen: 1 },
      { key: '期限が早い', misses: 1, dueAt: NOW - DAY_MS, lastSeen: 1 },
      { key: '', dueAt: 1 },
      // 期限を記録していなかった頃の保存内容: 間違えた問題はすぐ、正解した問題は翌日が期限
      { key: '旧・間違い', misses: 1, lastSeen: NOW - 2 * DAY_MS },
      { key: '旧・昨日より後に正解', misses: 0, lastSeen: NOW - DAY_MS + 1 },
    ]),
  });
  assert.deepEqual(
    getDueReviewEntries('ja', MODE).map((entry) => entry.key),
    ['旧・間違い', '期限が早い', '間違い3回', '間違い1回'],
  );
  assert.deepEqual(getDueReviewEntries('en', MODE), []);
});

test('自己ベストは点数と連続正解を別々に更新し、挑戦した回数を数える', (t) => {
  const storage = stubStorage(t, { [BEST_KEY]: JSON.stringify({ score: 7, bestStreak: 2, plays: 3 }) });
  const answers = [right('a'), wrong('b'), right('c'), right('d'), right('e')];
  assert.equal(getBestStreak(answers), 3);
  assert.equal(getBestStreak([]), 0);

  const best = save(answers);
  assert.deepEqual(best, { score: 7, bestStreak: 3, plays: 4, updatedAt: NOW });
  assert.deepEqual(storage.read(BEST_KEY), best);
  assert.deepEqual(loadQuizBest('ja', MODE), best);
  assert.deepEqual(loadQuizBest('ja', 'plant-to-insect'), NEVER_PLAYED);

  // 振るわなかった回は、挑戦した回数だけを増やす
  assert.deepEqual(save([wrong('a')]), { score: 7, bestStreak: 3, plays: 5, updatedAt: NOW });
});

test('記録が壊れていても、保存領域を使えなくても、クイズは続けられる', (t) => {
  stubStorage(t, { [BEST_KEY]: '{', [REVIEW_KEY]: '{"key":"配列ではない"}' });
  assert.deepEqual(loadQuizBest('ja', MODE), NEVER_PLAYED);
  assert.deepEqual(getDueReviewEntries('ja', MODE), []);

  const refuse = () => {
    throw new Error('blocked');
  };
  globalThis.window = { localStorage: { getItem: refuse, setItem: refuse } };
  assert.deepEqual(save([right('a')]), { score: 1, bestStreak: 1, plays: 1, updatedAt: NOW });
});
