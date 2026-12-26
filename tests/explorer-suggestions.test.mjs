import assert from 'node:assert/strict';
import test from 'node:test';

import { buildExplorerSuggestions } from '../src/utils/explorerSuggestions.js';
import { groupPlantImageFilesByBase } from '../src/utils/filename.js';

const insect = (name, fields = {}) => ({ id: name, name, type: 'moth', ...fields });

const suggest = (searchTerm, { activeTab = 'insects', locale = 'ja', insects = [], ...data } = {}) =>
  buildExplorerSuggestions({
    searchTerm,
    activeTab,
    locale,
    allInsects: insects,
    insectImageIndex: { imageNames: new Set(), imageExtensions: {}, normalizedEntries: [] },
    hostPlants: {},
    flowerVisitPlants: {},
    deadLeafPlants: {},
    plantDetails: {},
    baseToPlantFiles: new Map(),
    ...data,
  });
const namesOf = (suggestions) => suggestions.map((item) => item.name);

test('空白だけ（全角スペースも）なら候補を出さない', () => {
  const insects = [insect('アゲハ')];
  for (const term of ['', '  ', '　', undefined]) {
    assert.deepEqual(suggest(term, { insects }), []);
  }
});

test('ひらがな・半角カナでもカタカナの和名に一致する', () => {
  const insects = [insect('オオミズアオ'), insect('アゲハ')];
  assert.deepEqual(namesOf(suggest('おおみず', { insects })), ['オオミズアオ']);
  assert.deepEqual(namesOf(suggest('ｱｹﾞﾊ', { insects })), ['アゲハ']);
});

test('完全一致 → 先頭の一致 → 途中の一致の順に並べる', () => {
  const insects = ['オナガアゲハ', 'アゲハモドキ', 'アゲハ', 'キアゲハ'].map((name) => insect(name));
  assert.deepEqual(namesOf(suggest('アゲハ', { insects })), [
    'アゲハ',
    'アゲハモドキ',
    'オナガアゲハ',
    'キアゲハ',
  ]);
});

test('別名と異名でも見つかり、候補には正式な和名を出す', () => {
  const insects = [
    insect('ウスバアゲハ', { alternativeNames: 'ウスバシロチョウ、別の名前', synonyms: 'Parnassius glacialis; Other name' }),
  ];
  assert.deepEqual(namesOf(suggest('ウスバシロチョウ', { insects })), ['ウスバアゲハ']);
  assert.deepEqual(namesOf(suggest('parnassius glacialis', { insects })), ['ウスバアゲハ']);
});

test('同じ和名の昆虫が2つあれば、よく一致した方だけを候補にする', () => {
  const insects = [
    insect('シロオビ', { scientificName: 'Alba major' }),
    insect('シロオビ', { scientificName: 'Alba' }),
  ];
  assert.deepEqual(suggest('alba', { insects }).map((item) => item.subText), ['Alba']);
});

test('種の候補は個別ページへ進み、科・属の候補は一覧の検索になる', () => {
  const insects = [
    insect('アゲハ', {
      type: 'butterfly',
      scientificName: 'Papilio xuthus',
      classification: { familyJapanese: 'アゲハチョウ科', genus: 'Papilio' },
    }),
  ];
  const [species, family] = suggest('アゲハ', { insects });
  assert.equal(species.detailPath, '/butterfly/%E3%82%A2%E3%82%B2%E3%83%8F/');
  assert.equal(species.subText, 'Papilio xuthus');
  assert.deepEqual(family, {
    name: 'アゲハチョウ科',
    value: 'アゲハチョウ科',
    type: 'butterfly',
    subText: '科で検索',
    nameIsScientific: false,
  });
});

test('候補は最大10件', () => {
  const insects = Array.from({ length: 15 }, (_, i) => insect(`アゲハ${i}`));
  assert.equal(suggest('アゲハ', { insects }).length, 10);
});

test('英語では学名を表示し、選んだときの検索語も学名にする', () => {
  const insects = [insect('アゲハ', { type: 'butterfly', scientificName: 'Papilio xuthus' })];
  const [species] = suggest('アゲハ', { insects, locale: 'en' });
  assert.equal(species.name, 'Papilio xuthus');
  assert.equal(species.value, 'Papilio xuthus');
  assert.match(species.subText, /アゲハ/);
  assert.match(species.detailPath, /^\/en\/butterfly\//);
});

test('植物は別名でも見つかり、候補には正規名を出す', () => {
  const plants = {
    activeTab: 'plants',
    hostPlants: { サネカズラ: [] },
    plantDetails: { サネカズラ: { aliases: ['ビナンカズラ'] } },
  };
  assert.deepEqual(namesOf(suggest('ビナンカズラ', plants)), ['サネカズラ']);
});

test('植物の古い別名は見つかるが、同じ名前の標準和名より後ろに出す', () => {
  const plants = {
    activeTab: 'plants',
    hostPlants: { エゴノキ: [], チシャノキ: [] },
    plantDetails: {
      エゴノキ: { ambiguousAliases: ['チシャノキ'] },
      チシャノキ: { scientificName: 'Ehretia acuminata' },
    },
  };
  assert.deepEqual(namesOf(suggest('チシャノキ', plants)), ['チシャノキ', 'エゴノキ']);
});

test('植物は訪花・枯れ葉・プロフィールだけの記録からも候補にする', () => {
  const plants = {
    activeTab: 'plants',
    hostPlants: { ヤマザクラ: [] },
    flowerVisitPlants: { オオヤマザクラ: [] },
    deadLeafPlants: { カスミザクラ: [] },
    plantDetails: { マメザクラ: { profile: { text: '落葉小高木' } }, ミヤマザクラ: {} },
  };
  assert.deepEqual(namesOf(suggest('ザクラ', plants)), [
    'ヤマザクラ',
    'オオヤマザクラ',
    'カスミザクラ',
    'マメザクラ',
  ]);
});

test('植物の写真は別名の付いたファイルからも選び、葉より花を優先する', () => {
  const baseToPlantFiles = groupPlantImageFilesByBase(['ナラ_葉表', 'ナラ_花', 'ブナ']);
  assert.deepEqual([...baseToPlantFiles], [
    ['ナラ', ['ナラ_葉表', 'ナラ_花']],
    ['ブナ', ['ブナ']],
  ]);
  const suggestions = suggest('ナ', {
    activeTab: 'plants',
    hostPlants: { コナラ: [], ブナ: [], ナナカマド: [] },
    plantDetails: { コナラ: { aliases: new Set(['ナラ']) } },
    baseToPlantFiles,
  });
  const photoUrl = (file) => `/images/resized/plants/${encodeURIComponent(file)}.1024.jpg`;
  assert.deepEqual(
    Object.fromEntries(suggestions.map((item) => [item.name, item.image])),
    { ナナカマド: null, コナラ: photoUrl('ナラ_花'), ブナ: photoUrl('ブナ') },
  );
});
