import assert from 'node:assert/strict';
import test from 'node:test';

import { resolveQuizPlantImageFilename } from '../src/utils/quizPlantImage.js';

const choose = (plantImageFilenames, plantName = 'クヌギ') => resolveQuizPlantImageFilename({
  plantName,
  plantDetails: { クヌギ: { scientificName: 'Quercus acutissima' } },
  plantImageFilenames,
});

test('クイズの植物写真は、部位の付かない写真・葉・花の順に選ぶ', () => {
  assert.equal(choose(['クヌギ_花', 'クヌギ_葉', 'クヌギ_葉表', 'クヌギ']), 'クヌギ');
  assert.equal(choose(['クヌギ_花', 'クヌギ_葉', 'クヌギ_葉表']), 'クヌギ_葉表');
  assert.equal(choose(['クヌギ_樹皮', 'クヌギ_花']), 'クヌギ_花');
});

test('和名の写真を学名の写真より先に使う', () => {
  const scientific = choose(['Quercus_acutissima']);
  assert.equal(scientific, 'Quercus_acutissima');
  assert.equal(choose([scientific, 'クヌギ_樹皮']), 'クヌギ_樹皮');
});

test('優先順にない部位の写真でも使い、別の植物の写真は使わない', () => {
  assert.equal(choose(['ブナ', 'クヌギ_冬芽']), 'クヌギ_冬芽');
  assert.equal(choose(['アベマキ', 'クヌギハダ']), '');
  assert.equal(choose([]), '');
});
