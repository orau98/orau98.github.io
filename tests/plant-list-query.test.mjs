import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterPlantEntries,
  getPlantInsectCount,
  getPlantInsectNames,
  getPlantPrimaryName,
  hasPlantEntry,
  sortPlantEntries,
} from '../src/utils/plantListQuery.js';
import { mergePlantEntries } from '../src/utils/plantListMerge.js';
import { parseSearchQuery, PLANT_QUERY_ALIASES } from '../src/utils/searchQuery.js';

const plantDetails = {
  クヌギ: { family: 'ブナ科', familyLatin: 'Fagaceae', order: 'ブナ目', scientificName: 'Quercus  acutissima Carruth.' },
  コナラ: { family: 'ブナ科', familyLatin: 'Fagaceae', order: 'ブナ目', scientificName: 'Quercus serrata Murray', aliasNames: new Set(['ナラ']) },
  サクラ: { family: 'バラ科', familyLatin: 'Rosaceae', order: 'バラ目' },
  カスミザクラ: { family: 'バラ科', familyLatin: 'Rosaceae', order: 'バラ目', scientificName: 'Cerasus leveilleana', aliases: ['ケヤマザクラ'] },
  ノアザミ: { family: 'キク科', familyLatin: 'Asteraceae', order: 'キク目', scientificName: 'Cirsium japonicum' },
  ハルニレ: { family: 'ニレ科', familyLatin: 'Ulmaceae', order: 'バラ目', scientificName: 'Ulmus davidiana', profile: { text: '落葉高木' } },
};
const hostPlants = {
  サクラ: ['オビカレハ', 'モンクロシャチホコ', 'リンゴドクガ'],
  コナラ: ['アカシジミ', 'ヤママユ'],
  カスミザクラ: ['オビカレハ'],
  クヌギ: ['ヤママユ'],
};
const flowerVisitPlants = { サクラ: ['コツバメ'], ノアザミ: ['アゲハ'] };
const mergedHostPlants = mergePlantEntries({ hostPlants, flowerVisitPlants, plantDetails });

const filterNames = (criteria = {}, searchTerm = '') =>
  filterPlantEntries(mergedHostPlants, {
    plantDetails,
    hostPlants,
    flowerVisitPlants,
    imageMap: new Map([['コナラ', 'コナラ'], ['ハルニレ', 'ハルニレ']]),
    familyFilter: '',
    orderFilter: '',
    visitFilter: 'all',
    hostOnlyFilter: false,
    photoFilter: 'all',
    includeProfileOnly: false,
    searchQuery: parseSearchQuery(searchTerm, PLANT_QUERY_ALIASES),
    ...criteria,
  }).map(([plantName]) => plantName).sort();

test('昆虫の記録がない植物は、表示を選んだときだけ一覧に入る', () => {
  assert.deepEqual(filterNames(), ['カスミザクラ', 'クヌギ', 'コナラ', 'サクラ', 'ノアザミ']);
  assert.deepEqual(filterNames({ includeProfileOnly: true }), ['カスミザクラ', 'クヌギ', 'コナラ', 'サクラ', 'ノアザミ', 'ハルニレ']);
});

test('科は和名・ラテン名のどちらでも、大文字小文字を区別せずに絞り込み、目でも絞り込める', () => {
  for (const familyFilter of ['ブナ科', 'Fagaceae', 'FAGACEAE']) {
    assert.deepEqual(filterNames({ familyFilter }), ['クヌギ', 'コナラ'], familyFilter);
  }
  assert.deepEqual(filterNames({ orderFilter: 'バラ目' }), ['カスミザクラ', 'サクラ']);
  assert.deepEqual(filterNames({ familyFilter: 'ブナ科', orderFilter: 'バラ目' }), []);
});

test('「訪花のみ」は、幼虫の食草の記録もある植物を含まない', () => {
  assert.deepEqual(filterNames({ visitFilter: 'flower' }), ['ノアザミ']);
  assert.deepEqual(filterNames({ hostOnlyFilter: true }), ['カスミザクラ', 'クヌギ', 'コナラ', 'サクラ']);
});

test('写真ありは、写真の対応表にある植物だけを残す', () => {
  assert.deepEqual(filterNames({ photoFilter: 'has' }), ['コナラ']);
});

test('検索は名前・別名・科・学名を対象にし、すべての語を含む植物がなければどれかを含む植物を残す', () => {
  assert.deepEqual(filterNames({}, 'けやまざくら'), ['カスミザクラ']);
  assert.deepEqual(filterNames({}, 'ナラ'), ['コナラ']);
  // 学名の余分な空白は、そろえてから比べる
  assert.deepEqual(filterNames({}, 'quercus acutissima'), ['クヌギ']);
  assert.deepEqual(filterNames({}, 'ブナ科 コナラ'), ['コナラ']);
  assert.deepEqual(filterNames({}, 'コナラ クヌギ'), ['クヌギ', 'コナラ']);
});

const entries = [
  ['サクラ', ['オビカレハ', 'モンクロシャチホコ', 'リンゴドクガ']],
  ['コナラ', ['アカシジミ', 'ヤママユ']],
  ['カスミザクラ', ['オビカレハ']],
  ['クヌギ', ['ヤママユ']],
  ['不明', ['ヤガの一種']],
];
const sortNames = (options, list = entries) =>
  sortPlantEntries(list, {
    isEnglish: false,
    plantDetails,
    imageMap: new Map([['クヌギ', 'クヌギ'], ['カスミザクラ', 'カスミザクラ']]),
    plantInsectStats: null,
    sortMode: 'image',
    relevanceTerm: '',
    ...options,
  }).map(([plantName]) => plantName);

test('並べ替えは、同じ順位の中を名前順にし、「不明」を最後に置く', () => {
  assert.deepEqual(sortNames({ sortMode: 'image' }), ['カスミザクラ', 'クヌギ', 'コナラ', 'サクラ', '不明']);
  assert.deepEqual(sortNames({ sortMode: 'name' }), ['カスミザクラ', 'クヌギ', 'コナラ', 'サクラ', '不明']);
  assert.deepEqual(sortNames({ sortMode: 'family' }), ['カスミザクラ', 'サクラ', 'クヌギ', 'コナラ', '不明']);
  assert.deepEqual(sortNames({ sortMode: 'related' }), ['サクラ', 'コナラ', 'カスミザクラ', 'クヌギ', '不明']);
});

test('関連昆虫数順は、集計があれば集計の種数を使う', () => {
  const plantInsectStats = { countsByPlant: { クヌギ: 9, コナラ: 2, サクラ: 3 } };
  assert.deepEqual(sortNames({ sortMode: 'related', plantInsectStats }), ['クヌギ', 'サクラ', 'コナラ', 'カスミザクラ', '不明']);
});

test('検索中は、写真の有無より名前の一致度を優先する', () => {
  const found = [['アサクラザンショウ', ['アゲハ']], ['サクラタデ', ['ホソバセダカモクメ']], ['サクラ', ['オビカレハ']]];
  const imageMap = new Map([['アサクラザンショウ', 'アサクラザンショウ'], ['サクラタデ', 'サクラタデ']]);
  assert.deepEqual(sortNames({ imageMap }, found), ['アサクラザンショウ', 'サクラタデ', 'サクラ']);
  assert.deepEqual(sortNames({ imageMap, relevanceTerm: 'サクラ' }, found), ['サクラ', 'サクラタデ', 'アサクラザンショウ']);
});

test('並べ替えは元の配列を変えない', () => {
  const list = entries.slice();
  sortNames({ sortMode: 'name' }, list);
  assert.deepEqual(list, entries);
});

test('食草・訪花の表は、科名つきの植物名でも引ける', () => {
  assert.equal(hasPlantEntry(hostPlants, 'クヌギ'), true);
  assert.equal(hasPlantEntry(hostPlants, 'クヌギ(ブナ科)'), true);
  assert.equal(hasPlantEntry(hostPlants, 'ハルニレ'), false);
  assert.equal(hasPlantEntry(undefined, 'クヌギ'), false);
});

test('昆虫の種数は集計にない植物で null、名前は和名を先頭にする', () => {
  const stats = {
    countsByPlant: { クヌギ: 0, コナラ: 'x' },
    namesByPlant: { クヌギ: ['Aphis sp.', 'ヤママユ', 'Catocala sp.', 'アカシジミ'], コナラ: [] },
  };
  assert.equal(getPlantInsectCount(stats, 'クヌギ(ブナ科)'), 0);
  assert.equal(getPlantInsectCount(stats, 'コナラ'), null);
  assert.equal(getPlantInsectCount(null, 'クヌギ'), null);
  assert.deepEqual(getPlantInsectNames(stats, 'クヌギ', []), ['ヤママユ', 'アカシジミ', 'Aphis sp.', 'Catocala sp.']);
  assert.deepEqual(getPlantInsectNames(stats, 'コナラ', ['ヤママユ']), ['ヤママユ']);
});

test('植物の名前は、日本語では和名、英語では学名を使う', () => {
  assert.equal(getPlantPrimaryName('コナラ', plantDetails, false), 'コナラ');
  assert.equal(getPlantPrimaryName('コナラ', plantDetails, true), 'Quercus serrata Murray');
  assert.equal(getPlantPrimaryName('Quercus  sp.', plantDetails, false), 'Quercus  sp.');
  assert.equal(getPlantPrimaryName('Salix  integra', plantDetails, false), 'Salix integra');
});
