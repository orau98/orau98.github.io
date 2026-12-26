import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlantImageMap } from '../src/utils/plantImageMap.js';
import { buildPlantCanonicalMaps } from '../src/utils/plantListMerge.js';

const plantDetails = {
  クヌギ: { scientificName: 'Quercus acutissima Carruth.' },
  コナラ: { aliases: ['ナラ'] },
  ナンテン: { aliases: ['ナンテン（メギ科）'] },
};
const imageOf = (plantName, plantImageFilenames) =>
  buildPlantImageMap({
    plantNames: [plantName],
    plantDetails,
    plantImageFilenames,
    canonicalMaps: buildPlantCanonicalMaps(plantDetails),
  }).get(plantName);

test('植物名・別名・学名のどれかで始まる写真を使う', () => {
  assert.equal(imageOf('クヌギ', ['クヌギ']), 'クヌギ');
  assert.equal(imageOf('クヌギ', ['Quercus_acutissima']), 'Quercus_acutissima');
  assert.equal(imageOf('コナラ', ['ナラ_葉表']), 'ナラ_葉表');
  assert.equal(imageOf('ナンテン', ['ナンテン_実']), 'ナンテン_実');
});

test('別名で載っている植物にも、図鑑の名前の写真を使う', () => {
  assert.equal(imageOf('ナラ', ['コナラ_葉表']), 'コナラ_葉表');
});

test('ビナンカズラとサネカズラは、互いの写真を使う', () => {
  assert.equal(imageOf('サネカズラ', ['ビナンカズラ_実']), 'ビナンカズラ_実');
  assert.equal(imageOf('ビナンカズラ', ['サネカズラ_実']), 'サネカズラ_実');
});

test('写真が複数あれば、花などの優先度が高いものを選ぶ（ファイルの順番によらない）', () => {
  const files = ['クヌギ_樹皮', 'クヌギ_花', 'クヌギ_葉表'];
  assert.equal(imageOf('クヌギ', files), imageOf('クヌギ', [...files].reverse()));
  assert.equal(imageOf('クヌギ', files), 'クヌギ_花');
});

test('写真のない植物・科の名前・「不明」には写真を割り当てない', () => {
  assert.equal(imageOf('クヌギ', ['コナラ']), undefined);
  assert.equal(imageOf('ブナ科', ['ブナ科']), undefined);
  assert.equal(imageOf('不明', ['不明']), undefined);
  assert.equal(imageOf('クヌギ', []), undefined);
});
