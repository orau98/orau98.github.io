import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildAdultFlowerRecordMap,
  buildInsectDisplayNameMap,
  mergeFlowerVisitPlants,
  pickFeaturedPlants,
} from '../src/utils/explorerCatalog.js';

const adultFlower = (name) => ({ name, lifeStage: '成虫', plantPart: '花' });

test('訪花は「成虫」「花」にちょうど一致する記録だけを拾い、科名の注記を外す', () => {
  const map = buildAdultFlowerRecordMap([
    {
      name: 'ベニシジミ',
      hostPlantsDetailed: [
        adultFlower('ヒメジョオン（キク科）'),
        { name: 'シロツメクサ', lifeStage: ' 成虫 ', plantPart: ' 花 ' },
        adultFlower('ヒメジョオン'),
        { name: 'スイバ', lifeStage: '幼虫', plantPart: '花' },
        { name: 'ギシギシ', lifeStage: '成虫', plantPart: '花粉' },
        adultFlower('不明'),
      ],
    },
    { name: 'モンシロチョウ', hostPlantsDetailed: [adultFlower('ヒメジョオン')] },
    { name: '', hostPlantsDetailed: [adultFlower('タンポポ')] },
    { name: '記録のない蛾' },
    null,
  ]);
  assert.deepEqual(map, {
    ヒメジョオン: ['ベニシジミ', 'モンシロチョウ'],
    シロツメクサ: ['ベニシジミ'],
  });
});

test('訪花植物を足しても、配布データは書き換えず、植物の順番も変えない', () => {
  const indexed = { ヒメジョオン: ['ベニシジミ'], アザミ: ['アゲハ'] };
  const before = structuredClone(indexed);
  const merged = mergeFlowerVisitPlants(indexed, {
    シロツメクサ: ['ベニシジミ'],
    ヒメジョオン: ['モンシロチョウ', 'ベニシジミ'],
  });
  assert.deepEqual(Object.keys(merged), ['ヒメジョオン', 'アザミ', 'シロツメクサ']);
  assert.deepEqual(merged.ヒメジョオン, ['ベニシジミ', 'モンシロチョウ']);
  assert.deepEqual(indexed, before);
  assert.deepEqual(mergeFlowerVisitPlants(undefined, undefined), {});
});

test('英語表示の名前は学名を使い、学名がなければ和名のままにする', () => {
  const names = buildInsectDisplayNameMap([
    { name: 'アゲハ', scientificName: 'Papilio xuthus Linnaeus, 1767' },
    { name: '学名のない種' },
    { name: ' ' },
  ]);
  assert.deepEqual([...names], [
    ['アゲハ', 'Papilio xuthus Linnaeus, 1767'],
    ['学名のない種', '学名のない種'],
  ]);
});

test('代表の植物は関連する昆虫が多い順、同数なら和名順に10件まで選ぶ', () => {
  const insects = (count) => Array.from({ length: count }, (_, i) => `昆虫${i}`);
  const picked = pickFeaturedPlants({
    hostPlants: { クヌギ: insects(2), コナラ: insects(3), ミズナラ: insects(3) },
    flowerVisitPlants: { クヌギ: insects(5), アザミ: insects(2) },
    deadLeafPlants: { ブナ: insects(1) },
    // 集計があれば、一覧の件数と同じ数にするためそちらを使う
    plantInsectStats: { countsByPlant: { ブナ: 9, アザミ: 0 } },
  });
  assert.deepEqual(picked, [
    { name: 'ブナ', count: 9 },
    { name: 'クヌギ', count: 5 },
    { name: 'コナラ', count: 3 },
    { name: 'ミズナラ', count: 3 },
    { name: 'アザミ', count: 0 },
  ]);

  const many = Object.fromEntries(insects(15).map((name) => [name, ['アゲハ']]));
  assert.equal(
    pickFeaturedPlants({ hostPlants: many, flowerVisitPlants: {}, deadLeafPlants: {}, plantInsectStats: null }).length,
    10,
  );
});
