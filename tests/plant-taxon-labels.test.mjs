import test from 'node:test';
import assert from 'node:assert/strict';
import { getPlantTaxonOptions, getTopPlantFamilies, localizePlantTaxon, matchesPlantTaxon } from '../src/utils/plantTaxonLabels.js';

const plantDetails = {
  クヌギ: { family: 'ブナ科', familyLatin: 'Fagaceae', order: 'ブナ目', orderLatin: 'Fagales' },
  コナラ: { family: 'ブナ科', familyLatin: 'Fagaceae', order: 'ブナ目', orderLatin: 'Fagales' },
  サクラ: { familyName: 'バラ科', familyLatin: 'Rosaceae', order: 'バラ目', orderLatin: 'Rosales' },
  リンゴ: { family: 'バラ科', familyLatin: 'ROSACEAE', order: 'バラ目' },
  カツラ: { familyLatin: 'Cercidiphyllaceae' },
  名前のみ: { family: '不明' },
  記録なし: {},
};

test('科・目は、どちらの言語の名前でも、大文字小文字を区別せずに照合する', () => {
  for (const name of ['バラ科', 'Rosaceae', ' rosaceae ']) assert.equal(matchesPlantTaxon(plantDetails.リンゴ, 'family', name), true, name);
  assert.equal(matchesPlantTaxon(plantDetails.サクラ, 'family', 'バラ科'), true);
  assert.equal(matchesPlantTaxon(plantDetails.サクラ, 'order', 'バラ科'), false);
  assert.equal(matchesPlantTaxon(plantDetails.記録なし, 'family', 'バラ科'), false);
});

test('URLに残った別の言語の名前を、表示中の言語の名前にする', () => {
  assert.equal(localizePlantTaxon(plantDetails, 'family', 'fagaceae', false), 'ブナ科');
  assert.equal(localizePlantTaxon(plantDetails, 'family', 'ブナ科', true), 'Fagaceae');
  assert.equal(localizePlantTaxon(plantDetails, 'order', 'Rosales', false), 'バラ目');
  // データにない名前と空欄
  assert.equal(localizePlantTaxon(plantDetails, 'family', ' 架空科 ', false), '架空科');
  assert.equal(localizePlantTaxon(plantDetails, 'family', ' ', false), '');
});

test('選択肢は表記の大文字小文字だけの違いをまとめ、「不明」と空欄を除いて並べる', () => {
  assert.deepEqual(getPlantTaxonOptions(plantDetails, 'family', false), ['Cercidiphyllaceae', 'バラ科', 'ブナ科']);
  assert.deepEqual(getPlantTaxonOptions(plantDetails, 'family', true), ['Cercidiphyllaceae', 'Fagaceae', 'Rosaceae']);
  assert.deepEqual(getPlantTaxonOptions(plantDetails, 'order', true), ['Fagales', 'Rosales', 'バラ目']);
});

test('よく使う科は、植物の数が多い順に8つまで', () => {
  assert.deepEqual(getTopPlantFamilies(['クヌギ', 'コナラ', 'サクラ', '名前のみ', '記録なし', '詳細なし'], plantDetails, false), ['ブナ科', 'バラ科']);
  const many = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [`植物${i}`, { family: `科${i}` }]));
  assert.equal(getTopPlantFamilies(Object.keys(many), many, false).length, 8);
});
