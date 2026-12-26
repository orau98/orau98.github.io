import test from 'node:test';
import assert from 'node:assert/strict';
import { renderPlantProfileSections } from '../scripts/lib/meta/ja/plantProfile.mjs';
import { buildAdditionalPlantProfileEntries, buildPlantProfileFacts, plantProfilePresentation } from '../src/utils/plantProfileFacts.js';

const read = (facts) => facts.map(({ label, value }) => `${label}: ${value}`);

test('プロフィールに記載のある項目だけを、決まった順と表示言語の見出しで並べる', () => {
  const profile = { distinguishingFeatures: '葉裏が緑色', habitat: ' ', flowerPeriod: '4 ー 5月', habit: '落葉高木', height: '15 m', distribution: '本州', source: '日本の野生植物' };
  assert.deepEqual(buildPlantProfileFacts(profile, false).map((fact) => fact.key), ['distribution', 'flowerPeriod', 'distinguishingFeatures']);
  assert.deepEqual(read(buildPlantProfileFacts(profile, false)), ['分布: 本州', '花期: 4～5月', '類似種との見分け方: 葉裏が緑色']);
  assert.deepEqual(read(buildPlantProfileFacts(profile, true)), ['Distribution: 本州', 'Flowering: 4～5月', 'Identification: 葉裏が緑色']);
  assert.deepEqual(buildPlantProfileFacts(null, false), []);
});

test('生活型・高さだけでは欄を作らず、静的ページでも分布の後に出典を独立して載せる', () => {
  const profile = { habit: '常緑高木', height: '幹の高さ20 mに達する', source: '日本の野生植物 第1巻', printedPage: '562' };
  assert.deepEqual(buildPlantProfileFacts(profile, false), []);
  assert.equal(renderPlantProfileSections('アカガシ', { profile }), '');
  const html = renderPlantProfileSections('アカガシ', { profile: { ...profile, distribution: '本州・四国・九州' } });
  assert.doesNotMatch(html, /常緑高木|幹の高さ/);
  assert.match(html, /<h3>分布<\/h3>\s*<p>本州・四国・九州<\/p>\s*<p class="profile-source">.*日本の野生植物 第1巻 p\.562/);
  assert.doesNotMatch(html, /<dt>|特徴/);
  const fields = buildPlantProfileFacts({ flowerPeriod: '4月' }, false);
  assert.deepEqual(plantProfilePresentation(fields, false), { heading: '花期', paragraphs: ['4月'], fields: [] });
});

test('比較名は本文に独立して現れたときだけ重複を省く', () => {
  const present = text => plantProfilePresentation(buildPlantProfileFacts({
    similarTaxa: 'ツガ', distinguishingFeatures: text, distribution: '本州',
  }, false), false);
  assert.deepEqual(present('ツガより高所に生える').fields.map(fact => fact.key), ['distribution']);
  assert.deepEqual(present('コメツガの葉は短い').fields.map(fact => fact.key), ['distribution', 'similarTaxa']);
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
