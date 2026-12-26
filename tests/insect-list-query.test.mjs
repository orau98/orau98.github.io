import test from 'node:test';
import assert from 'node:assert/strict';
import { buildHomePreview } from '../scripts/lib/homePreview.mjs';
import {
  filterInsectsByCriteria,
  getInsectFamilyOptions,
  getInsectGenusOptions,
  sortInsects,
} from '../src/utils/insectListQuery.js';
import { INSECT_COLLECTION_KEYS } from '../src/utils/siteTaxonomy.js';

const filterIds = (insects, criteria) =>
  filterInsectsByCriteria(insects, {
    hostFilter: 'all',
    familyFilter: '',
    genusFilter: '',
    emergenceFilter: '',
    seasonFilter: '',
    classificationTerm: '',
    ...criteria,
  }).map((insect) => insect.id);

const sortIds = (insects, options) =>
  sortInsects(insects, {
    locale: 'ja',
    sortMode: 'image',
    relevanceTerm: '',
    isSearching: false,
    imageMap: new Map(),
    ...options,
  }).map((insect) => insect.id);

test('「不明」などの仮の記載だけの昆虫は、食草情報なしとして扱う', () => {
  const insects = [
    { id: 'plant', hostPlants: ['コナラ(ブナ科)'] },
    { id: 'text', hostPlants: '不明；コナラ' },
    { id: 'unknown', hostPlants: ['不明'] },
    { id: 'unknown-en', hostPlants: ['Unknown host'] },
    { id: 'family-only', hostPlants: ['(ブナ科)'] },
    { id: 'none' },
  ];
  assert.deepEqual(filterIds(insects, { hostFilter: 'has' }), ['plant', 'text']);
  assert.deepEqual(filterIds(insects, { hostFilter: 'none' }), ['unknown', 'unknown-en', 'family-only', 'none']);
});

test('出現期は日本語と英語の月で絞り込め、冬は12月から2月まで', () => {
  const insects = [
    { id: 'june', emergenceTime: '6月' },
    { id: 'may-july', emergenceTime: '5月〜7月' },
    { id: 'december', emergenceTime: '12月' },
    { id: 'february', emergenceTime: '2月' },
    { id: 'none' },
  ];
  assert.deepEqual(filterIds(insects, { emergenceFilter: '6月' }), ['june', 'may-july']);
  assert.deepEqual(filterIds(insects, { emergenceFilter: 'Jun' }), ['june', 'may-july']);
  assert.deepEqual(filterIds(insects, { seasonFilter: 'winter' }), ['december', 'february']);
  assert.deepEqual(filterIds(insects, { seasonFilter: 'spring' }), ['may-july']);
});

const taxa = [
  { id: 'xuthus', scientificName: 'Papilio xuthus', classification: { familyJapanese: 'アゲハチョウ科', family: 'Papilionidae', subfamilyJapanese: 'アゲハチョウ亜科', genus: 'Papilio' } },
  { id: 'catocala', scientificName: 'Catocala fraxini', classification: { familyJapanese: 'ヤガ科', family: 'Noctuidae' } },
  { id: 'unnamed', scientificName: 'ヤガの一種', family: 'ヤガ科' },
];

test('属の欄が空なら、学名の先頭の語を属として扱う', () => {
  assert.deepEqual(filterIds(taxa, { genusFilter: 'catocala' }), ['catocala']);
  assert.deepEqual(getInsectGenusOptions(taxa, 'ja'), ['Catocala', 'Papilio']);
});

test('科は和名・ラテン名のどちらでも絞り込め、選択肢は表示中の言語で出す', () => {
  assert.deepEqual(filterIds(taxa, { familyFilter: 'ヤガ科' }), ['catocala', 'unnamed']);
  assert.deepEqual(filterIds(taxa, { familyFilter: 'noctuidae' }), ['catocala']);
  assert.deepEqual(getInsectFamilyOptions(taxa.slice(0, 2), 'ja'), ['アゲハチョウ科', 'ヤガ科']);
  assert.deepEqual(getInsectFamilyOptions(taxa.slice(0, 2), 'en'), ['Noctuidae', 'Papilionidae']);
});

test('分類名の絞り込みは、亜科や学名の一部でも、ひらがなでも一致する', () => {
  assert.deepEqual(filterIds(taxa, { classificationTerm: 'あげはちょう亜科' }), ['xuthus']);
  assert.deepEqual(filterIds(taxa, { classificationTerm: 'noctuidae' }), ['catocala']);
  assert.deepEqual(filterIds(taxa, { classificationTerm: 'fraxini' }), ['catocala']);
});

const insects = [
  { id: 'c', name: 'ウスバ', classification: { familyJapanese: 'ヤガ科' }, emergenceTime: '3月', hostPlants: ['コナラ', 'クヌギ'] },
  { id: 'a', name: 'アオバ', classification: { familyJapanese: 'ヤガ科' }, emergenceTime: '4月〜9月', hostPlants: ['コナラ'] },
  { id: 'd', name: 'エゾ', classification: { familyJapanese: 'シャクガ科' } },
  { id: 'b', name: 'イラガ', classification: { familyJapanese: 'イラガ科' }, emergenceTime: '6月', hostPlants: ['コナラ', 'クヌギ'] },
];

test('並べ替えは、同じ順位の中を名前順にする', () => {
  const imageMap = new Map([['d', 'エゾ'], ['c', 'ウスバ']]);
  assert.deepEqual(sortIds(insects, { sortMode: 'image', imageMap }), ['c', 'd', 'a', 'b']);
  assert.deepEqual(sortIds(insects, { sortMode: 'name', imageMap }), ['a', 'b', 'c', 'd']);
  assert.deepEqual(sortIds(insects, { sortMode: 'family', imageMap }), ['b', 'd', 'a', 'c']);
  assert.deepEqual(sortIds(insects, { sortMode: 'plantCount', imageMap }), ['b', 'c', 'a', 'd']);
  // 出現期の記録がない昆虫は最後
  assert.deepEqual(sortIds(insects, { sortMode: 'season', imageMap }), ['c', 'a', 'b', 'd']);
});

test('検索中の既定の並びは、名前の一致度・写真の有無・科の順にそろえる', () => {
  const found = [
    { id: 'partial', name: 'クロアゲハ', classification: { familyJapanese: 'アゲハチョウ科' } },
    { id: 'moth', name: 'アゲハモドキ', classification: { familyJapanese: 'アゲハモドキガ科' } },
    { id: 'exact', name: 'アゲハ', classification: { familyJapanese: 'アゲハチョウ科' } },
    { id: 'swallowtail', name: 'ジャコウアゲハ', classification: { familyJapanese: 'アゲハチョウ科' } },
  ];
  const imageMap = new Map([['partial', 'クロアゲハ']]);
  assert.deepEqual(sortIds(found, { relevanceTerm: 'アゲハ', isSearching: true, imageMap }), ['exact', 'moth', 'partial', 'swallowtail']);
  assert.deepEqual(sortIds(found, { isSearching: true, imageMap }), ['partial', 'exact', 'swallowtail', 'moth']);
});

test('並べ替えは元の配列を変えない', () => {
  const list = insects.slice();
  sortIds(list, { sortMode: 'name' });
  assert.deepEqual(list, insects);
});

test('既定の並びは、先読みの48件（ビルド時に作る1ページ目）と同じ', () => {
  const moths = ['ウスバ', 'アオバ', 'イラガ', 'エゾ', 'アカ'].map((name, i) => ({ id: `m${i}`, name, scientificName: `Genus${i} species`, type: 'moth' }));
  const photos = [1, 3, 4].map((i) => `Genus${i}_species`);
  const preview = buildHomePreview({
    collections: { ...Object.fromEntries(INSECT_COLLECTION_KEYS.map((key) => [key, []])), moths },
    imageIndex: { names: photos, exts: Object.fromEntries(photos.map((name) => [name, '.jpg'])) },
    version: 'v1',
  });
  const imageMap = new Map([1, 3, 4].map((i) => [`m${i}`, `Genus${i}_species`]));
  assert.deepEqual(sortIds(moths, { imageMap }), preview.records.map((insect) => insect.id));
});
