import assert from 'node:assert/strict';
import test from 'node:test';

import { buildWeaknessItems, summarizeBest } from '../src/utils/quizText.js';

const missed = (plantFamily, insectFamily, taxonRank = 'species') => ({
  question: {
    explanation: {
      plant: { family: plantFamily, taxonRank },
      insect: { classification: { familyJapanese: insectFamily } },
    },
  },
});

test('弱点は、植物の科・昆虫の科・植物の区分から最も多い1つずつを挙げる', () => {
  const answers = [
    missed('ブナ科', 'ヤガ科', 'genus'),
    missed('ブナ科', 'シャクガ科', 'genus'),
    missed('バラ科', 'シャクガ科'),
  ];
  assert.deepEqual(buildWeaknessItems(answers, false), [
    { label: 'ブナ科の食草', count: 2 },
    { label: 'シャクガ科の昆虫', count: 2 },
    { label: '属レベルの植物', count: 2 },
  ]);
  assert.deepEqual(
    buildWeaknessItems(answers, true).map((item) => item.label),
    ['Host plants in ブナ科', 'Insects in シャクガ科', 'genus-level plant'],
  );
  assert.deepEqual(buildWeaknessItems([], false), []);
});

test('同じ数の弱点は、文字コード順ではなく五十音順で選ぶ', () => {
  const answers = [missed('クワ科', 'ヤガ科'), missed('グミ科', 'ヤガ科')];
  assert.equal(buildWeaknessItems(answers, false)[0].label, 'グミ科の食草');
});

test('正解の植物に科の記録がなければ、正解の選択肢の科を使う', () => {
  const [item] = buildWeaknessItems([{
    correctOptionId: 'b',
    question: { options: [{ id: 'a', family: 'バラ科' }, { id: 'b', family: 'ブナ科' }] },
  }], false);
  assert.deepEqual(item, { label: 'ブナ科の食草', count: 1 });
});

test('自己ベストは点数と連続正解で表し、記録がなければ0とする', () => {
  assert.equal(summarizeBest({ score: 8, bestStreak: 5, plays: 2 }, false), '10問中8問・連続5問');
  assert.equal(summarizeBest({ score: 8, bestStreak: 5, plays: 2 }, true), '8/10, streak 5');
  assert.equal(summarizeBest(null, false), '10問中0問・連続0問');
});
