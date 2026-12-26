import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import {
  classifyGenusFromLite,
  classifyGenusFromYListRows,
  classifyPlantFromDetails,
  classifyPlantFromLite,
  classifyPlantFromYListRows,
  classifyTaxonFromLite,
  classifyTaxonFromYListRows,
  getPlantTaxonKind,
} from '../src/utils/plantClassification.js';

const FAGACEAE = { familyJp: 'ブナ科', familyEn: 'Fagaceae', orderJp: 'ブナ目', orderEn: 'FAGALES' };
const LITE = {
  plants: {
    ミズナラ: { ...FAGACEAE, scientificName: 'Quercus crispula var. crispula', aliases: ['オオナラ', 'ミズナラ'] },
    カシワ: { ...FAGACEAE, scientificName: 'Quercus dentata', aliases: [] },
    ブナ: { ...FAGACEAE, scientificName: 'Fagus crenata', aliases: [] },
  },
  aliasToCanonical: { オオナラ: 'ミズナラ' },
  familiesMap: { ブナ科: ['ミズナラ', 'カシワ', 'ブナ'] },
  ordersMap: { ブナ目: ['ミズナラ', 'カシワ'] },
};
const QUERCUS_MAPPING = { コナラ属: { family: 'ブナ科', scientificName: 'Quercus' } };

test('名前の末尾で、科・目・属の一覧ページか1つの植物のページかを決める', () => {
  assert.deepEqual(['ブナ科', 'ブナ目', 'コナラ属', 'コナラ属の一種', 'カシワ', ''].map(getPlantTaxonKind),
    ['family', 'order', 'genus', '', '', '']);
});

test('植物データにある名前は、科名の注記やURLの記号を除いた名前へ移動させる', () => {
  const plantDetails = { クヌギ: { family: 'ブナ科', familyLatin: 'Fagaceae', order: 'ブナ目', orderLatin: 'Fagales', genus: 'Quercus', scientificName: 'Quercus acutissima', aliases: ['ツルバミ', 'クヌギ', ''] } };
  const classify = (name, rawName = name) => classifyPlantFromDetails(plantDetails, { name, rawName });
  assert.deepEqual(classify('クヌギ'), {
    taxonomy: { familyJp: 'ブナ科', familyEn: 'Fagaceae', orderJp: 'ブナ目', orderEn: 'Fagales', genus: 'Quercus', scientificName: 'Quercus acutissima' },
    canonicalName: 'クヌギ', aliasNames: ['ツルバミ'], redirectTo: '',
  });
  assert.equal(classify('クヌギ（ブナ科）').redirectTo, 'クヌギ');
  assert.equal(classify('クヌギ', '「クヌギ」').redirectTo, 'クヌギ');
  assert.equal(classify('カシワ'), null);
});

test('YListの別名は和名へ移動させ、別名の静的ページがあるときは移動させない', () => {
  const classify = (name, hasStaticPage = false) => classifyPlantFromLite(LITE, { name, rawName: name, hasStaticPage });
  assert.deepEqual(classify('オオナラ'), {
    taxonomy: { ...FAGACEAE, genus: '', scientificName: 'Quercus crispula var. crispula' },
    canonicalName: 'ミズナラ', aliasNames: ['オオナラ'], redirectTo: 'ミズナラ',
  });
  assert.equal(classify('オオナラ', true).redirectTo, '');
  assert.equal(classify('ミズナラ').redirectTo, '');
  assert.equal(classify('ない植物'), null);
});

test('科・目のページには、属する植物を五十音順に並べる', () => {
  const none = { familyJp: '', familyEn: '', orderJp: '', orderEn: '', genus: '', scientificName: '' };
  assert.deepEqual(classifyTaxonFromLite(LITE, { name: 'ブナ科', taxonKind: 'family' }),
    { taxonomy: { ...none, familyJp: 'ブナ科' }, members: ['カシワ', 'ブナ', 'ミズナラ'] });
  assert.deepEqual(classifyTaxonFromLite(LITE, { name: 'ブナ目', taxonKind: 'order' }),
    { taxonomy: { ...none, orderJp: 'ブナ目' }, members: ['カシワ', 'ミズナラ'] });
  assert.equal(classifyTaxonFromLite(LITE, { name: 'ない科', taxonKind: 'family' }), null);
});

test('属のページには学名の属が同じ植物を並べ、YListになければ植物データから集める', () => {
  const plantDetails = { コナラ属の一種: { genus: 'Quercus' }, スダジイ: { genusScientificName: 'Castanopsis ' }, シイ属: { scientificName: 'Castanopsis sp.', family: '不明' } };
  assert.deepEqual(classifyGenusFromLite(LITE, { name: 'コナラ属', plantDetails, genusMapping: QUERCUS_MAPPING }),
    { taxonomy: { ...FAGACEAE, genus: 'Quercus', scientificName: 'Quercus' }, members: ['カシワ', 'ミズナラ'] });
  assert.deepEqual(classifyGenusFromLite(LITE, { name: 'シイ属', plantDetails, genusMapping: {} }), {
    taxonomy: { familyJp: '', familyEn: '', orderJp: '', orderEn: '', genus: 'Castanopsis', scientificName: 'Castanopsis' },
    members: ['スダジイ'],
  });
});

test('属する植物が見つからない属は、分かった学名と科だけを今の分類に足す', () => {
  const genus = { name: 'コナラ属', plantDetails: {}, genusMapping: QUERCUS_MAPPING };
  const previous = { familyJp: '前の科', familyEn: 'Previous', orderJp: '前の目', orderEn: 'PREVIOUS', genus: '', scientificName: '' };
  const { taxonomy, members } = classifyGenusFromLite({}, genus);
  assert.deepEqual(taxonomy(previous), { ...previous, familyJp: 'ブナ科', genus: 'Quercus', scientificName: 'Quercus' });
  assert.equal(members, undefined);
  assert.equal(classifyGenusFromLite(LITE, { ...genus, genusMapping: {} }), null);
});

const YLIST_ROWS = [
  { 和名: 'ミズナラ', 別名: 'オオナラ、カシワ', 学名: '', '学名 withAuthor': 'Quercus crispula Blume', 'LAPG 科名': 'ブナ科', 'LAPG Family': 'Fagaceae', 'LAPGII::LAPG 目': 'ブナ目', 'LAPGII::LAPG Order': 'Fagales' },
  { 和名: 'カシワ', 別名: '', 学名: 'Quercus dentata', 'LAPGII::LAPG科名': 'ブナ科', 'Engler 科名': '別の科', 'LAPGII::LAPG 目': 'ブナ目', 'LAPGII::LAPG Order': 'Fagales' },
];

test('YListのCSVでは、和名が一致する行を別名の行より優先する', () => {
  const classify = (name, hasStaticPage = false) => classifyPlantFromYListRows(YLIST_ROWS, { name, hasStaticPage });
  assert.equal(classify('カシワ').taxonomy.scientificName, 'Quercus dentata');
  assert.deepEqual(classify('オオナラ'), {
    taxonomy: { familyJp: 'ブナ科', familyEn: 'Fagaceae', orderJp: 'ブナ目', orderEn: 'Fagales', genus: 'Quercus', scientificName: 'Quercus crispula Blume' },
    canonicalName: 'ミズナラ', aliasNames: ['オオナラ', 'カシワ'], redirectTo: 'ミズナラ',
  });
  assert.equal(classify('オオナラ', true).redirectTo, '');
  assert.equal(classify('ブナ'), null);
});

test('YListのCSVでも、科・目・属に属する植物を集める', () => {
  const members = ['カシワ', 'ミズナラ'];
  assert.deepEqual(classifyTaxonFromYListRows(YLIST_ROWS, { name: 'ブナ科', taxonKind: 'family' }),
    { taxonomy: { familyJp: 'ブナ科', familyEn: 'Fagaceae', orderJp: 'ブナ目', orderEn: 'Fagales', genus: '', scientificName: '' }, members });
  assert.deepEqual(classifyTaxonFromYListRows(YLIST_ROWS, { name: 'ブナ目', taxonKind: 'order' }),
    { taxonomy: { familyJp: '', familyEn: '', orderJp: 'ブナ目', orderEn: 'Fagales', genus: '', scientificName: '' }, members });
  assert.equal(classifyTaxonFromYListRows(YLIST_ROWS, { name: '別の科', taxonKind: 'family' }), null);
  assert.deepEqual(classifyGenusFromYListRows(YLIST_ROWS, { name: 'コナラ属', plantDetails: {}, genusMapping: QUERCUS_MAPPING }),
    { taxonomy: { familyJp: 'ブナ科', familyEn: '', orderJp: 'ブナ目', orderEn: '', genus: 'Quercus', scientificName: 'Quercus' }, members });
});

test('軽量版で決まればCSVを読まず、属する植物が見つからない属は分かった分を渡してからCSVで探す', async (t) => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'plant-classification-'));
  const originalFetch = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = originalFetch;
    fs.rmSync(directory, { recursive: true, force: true });
  });
  const bundle = path.join(directory, 'loader.cjs');
  await build({
    entryPoints: [fileURLToPath(new URL('../src/services/plantClassificationLoader.js', import.meta.url))],
    define: { 'import.meta.env': '{"BASE_URL":"/","DEV":false}' },
    platform: 'node', bundle: true, format: 'cjs', outfile: bundle,
  });
  const { loadPlantClassification } = createRequire(import.meta.url)(bundle);
  const files = {
    '/assets/data-lite/ylist-lite.json': JSON.stringify(LITE),
    '/genus_mapping.csv': '属和名,科名,属学名\nクリ属,ブナ科,Castanea\n',
    '/20210514YList_download.csv': '\ufeff和名,別名,学名\nクリ,シバグリ,Castanea crenata\n',
  };
  const load = async (name, plantDetails = {}) => {
    const steps = [];
    globalThis.fetch = async (url) => {
      steps.push(url);
      return new Response(files[url] ?? '', { status: url in files ? 200 : 404 });
    };
    await loadPlantClassification({
      name, rawName: name, plantDetails, taxonKind: getPlantTaxonKind(name), locale: 'ja',
      apply: (found) => steps.push(found.members || found.redirectTo || found.canonicalName || found.taxonomy({}).genus),
    });
    return steps;
  };
  const [liteUrl, mappingUrl, csvUrl] = Object.keys(files);
  assert.deepEqual(await load('カシワ'), [liteUrl, 'カシワ']);
  // 当サイトの植物データにある名前は、YListでは別名でも移動させない
  assert.deepEqual(await load('オオナラ'), [liteUrl, 'ミズナラ']);
  assert.deepEqual(await load('オオナラ', { オオナラ: { family: 'ブナ科' } }), [liteUrl, 'オオナラ']);
  assert.deepEqual(await load('シバグリ'), [liteUrl, csvUrl, 'クリ']);
  assert.deepEqual(await load('クリ属'), [liteUrl, mappingUrl, 'Castanea', csvUrl, ['クリ']]);
  delete files[liteUrl];
  assert.deepEqual(await load('クリ'), [liteUrl, csvUrl, 'クリ']);
});
