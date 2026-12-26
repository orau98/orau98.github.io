import test from 'node:test';
import assert from 'node:assert/strict';
import { buildAdditionalPlantProfileEntries, buildPlantProfileFacts } from '../src/utils/plantProfileFacts.js';

const read = (facts) => facts.map(({ label, value }) => `${label}: ${value}`);

test('プロフィールに記載のある項目だけを、決まった順と表示言語の見出しで並べる', () => {
  const profile = { distinguishingFeatures: '葉裏が緑色', habitat: ' ', flowerPeriod: '4 ー 5月', habit: '落葉高木', height: '', source: '日本の野生植物' };
  assert.deepEqual(buildPlantProfileFacts(profile, false).map((fact) => fact.key), ['habit', 'flowerPeriod', 'distinguishingFeatures']);
  assert.deepEqual(read(buildPlantProfileFacts(profile, false)), ['生活型: 落葉高木', '花期: 4～5月', '類似種との見分け方: 葉裏が緑色']);
  assert.deepEqual(read(buildPlantProfileFacts(profile, true)), ['Habit: 落葉高木', 'Flowering: 4～5月', 'Identification: 葉裏が緑色']);
  assert.deepEqual(buildPlantProfileFacts(null, false), []);
});

test('別の名前のプロフィールは、出典上の名前・学名・科名を先頭に置き、記載がなければそう示す', () => {
  const profile = { sourcePlantName: 'ミヤマキハダ', scientificName: '', family: '', familyLatin: '', genusJp: '', similarTaxa: 'オオバキハダ', source: '日本の野生植物 第2巻', page: '57', printedPage: '112' };
  const [japanese] = buildAdditionalPlantProfileEntries([profile], false);
  assert.equal(japanese.sourcePlantName, 'ミヤマキハダ');
  assert.equal(japanese.profile, profile);
  assert.deepEqual(read(japanese.facts), [
    '出典上の植物名: ミヤマキハダ',
    '出典上の学名: このプロフィールには記載なし',
    '出典上の科名: このプロフィールには記載なし',
    '比較対象: オオバキハダ',
  ]);
  const [english] = buildAdditionalPlantProfileEntries([{ scientificName: 'Phellodendron amurense', family: 'ミカン科', familyLatin: 'Rutaceae', genusJp: 'キハダ属', habit: '高木' }], true);
  assert.deepEqual(read(english.facts), [
    'Source plant name: Not stated in this profile',
    'Source scientific name: Phellodendron amurense',
    'Source family: ミカン科 / Rutaceae',
    'Genus: キハダ属',
    'Habit: 高木',
  ]);
  // 学名だけを斜体にするための印は、実際の学名があるときだけ付ける
  assert.deepEqual([japanese, english].map(({ facts }) => facts.filter((fact) => fact.isScientificName).length), [0, 1]);
});

test('別の名前のプロフィールのキーは、同じ内容が並んでも重ならない', () => {
  const profile = { sourcePlantName: 'ミヤマキハダ', source: '日本の野生植物', page: '57', printedPage: '' };
  const entries = buildAdditionalPlantProfileEntries([profile, null, profile], false);
  assert.deepEqual(entries.map((entry) => entry.key), ['ミヤマキハダ:日本の野生植物:57:0', 'ミヤマキハダ:日本の野生植物:57:1']);
  assert.deepEqual(buildAdditionalPlantProfileEntries(undefined, false), []);
});
