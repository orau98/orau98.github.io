import assert from 'node:assert/strict';
import test from 'node:test';

import { buildPlantInsectStats } from '../src/utils/plantInsectStats.js';

test('昆虫データがまだ無いときは空の集計を返す', () => {
  const empty = { countsByPlant: {}, namesByPlant: {} };
  assert.deepEqual(buildPlantInsectStats([], {}, { クヌギ: ['アカシジミ'] }), empty);
  assert.deepEqual(buildPlantInsectStats(undefined), empty);
});

test('食草・訪花・枯れ葉・採集のどこに出ていても、同じ昆虫は1種と数える', () => {
  const insects = [
    { id: 'species-1', name: 'アカシジミ' },
    { id: 'species-2', name: 'オオミズアオ' },
  ];
  const { countsByPlant, namesByPlant } = buildPlantInsectStats(
    insects,
    { コナラ: { collectionInsects: ['オオミズアオ', 'アカシジミ'] } },
    { コナラ: ['アカシジミ'], クヌギ: [] },
    { コナラ: ['アカシジミ'] },
    { コナラ: ['アカシジミ'], ブナ: ['オオミズアオ'] },
  );
  assert.deepEqual(countsByPlant, { コナラ: 2, クヌギ: 0, ブナ: 1 });
  assert.deepEqual(namesByPlant, {
    コナラ: ['アカシジミ', 'オオミズアオ'],
    クヌギ: [],
    ブナ: ['オオミズアオ'],
  });
});

test('同じ名前の種が複数あるときは、名前だけの記録を数えず、種ごとの記録だけを数える', () => {
  const insects = [
    { id: 'species-1', name: 'ドウメイガ', hostPlantsDetailed: [{ name: 'エノキ' }] },
    { id: 'species-2', name: 'ドウメイガ' },
  ];
  const { countsByPlant } = buildPlantInsectStats(
    insects,
    {},
    { エノキ: ['ドウメイガ'], ケヤキ: ['ドウメイガ'] },
  );
  assert.deepEqual(countsByPlant, { エノキ: 1, ケヤキ: 0 });
});

test('別名（配列でも Set でも）と科名つきの表記に付いた記録は、正規名の植物に合算する', () => {
  const insects = [
    { id: 'species-1', name: 'アカシジミ' },
    { id: 'species-2', name: 'オオミズアオ' },
  ];
  const plantDetails = {
    コナラ: { aliases: ['ナラ'] },
    エゴノキ: { aliasNames: new Set(['チシャノキ']) },
  };
  const { countsByPlant } = buildPlantInsectStats(insects, plantDetails, {
    'コナラ（ブナ科）': ['アカシジミ'],
    ナラ: ['オオミズアオ'],
    チシャノキ: ['オオミズアオ'],
  });
  assert.equal(countsByPlant.コナラ, 2);
  assert.equal(countsByPlant.エゴノキ, 1);
});

test('植物ではない資源（菌類・樹皮など）の記録は数えない', () => {
  const insects = [
    {
      id: 'species-1',
      name: 'キノコガ',
      hostPlantsDetailed: [
        { name: 'ブナ', resourceType: 'substrate' },
        { name: 'コナラ' },
      ],
    },
  ];
  const { countsByPlant } = buildPlantInsectStats(insects, {}, { ブナ: [], コナラ: [] });
  assert.deepEqual(countsByPlant, { ブナ: 0, コナラ: 1 });
});

test('食草が1つの文字列なら区切り文字で分け、詳しい記録があればそちらだけを使う', () => {
  const insects = [
    { id: 'species-1', name: 'アカシジミ', hostPlants: 'コナラ；クヌギ、不明' },
    { id: 'species-2', name: 'オオミズアオ', hostPlants: ['コナラ', 'ブナ'] },
    {
      id: 'species-3',
      name: 'ヤママユ',
      hostPlants: ['ブナ'],
      hostPlantsDetailed: [{ name: 'クヌギ' }],
    },
  ];
  const { countsByPlant } = buildPlantInsectStats(
    insects,
    {},
    { コナラ: [], クヌギ: [], ブナ: [], 不明: [] },
  );
  assert.deepEqual(countsByPlant, { コナラ: 2, クヌギ: 2, ブナ: 1 });
});
