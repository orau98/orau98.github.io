import assert from 'node:assert/strict';
import test from 'node:test';

import { buildPlantDisplayData } from '../src/utils/insectCardData.js';
import { buildFlowerVisitMap } from '../src/utils/flowerVisitPlants.js';

test('軽量catalogでも食草と訪花植物を分けてカード表示できる', () => {
  const insect = {
    name: 'テストガ',
    hostPlants: ['ヤナギ（ヤナギ科）'],
    flowerVisitPlants: ['フジ（マメ科）', 'フジ（マメ科）'],
  };
  assert.deepEqual(buildPlantDisplayData(insect), {
    hostNames: ['ヤナギ'],
    flowerNames: ['フジ'],
  });
});

test('軽量catalogの訪花植物から植物逆引きマップを復元できる', () => {
  assert.deepEqual(
    buildFlowerVisitMap([
      { name: 'テストガA', flowerVisitPlants: ['フジ（マメ科）'] },
      { name: 'テストガB', flowerVisitPlants: ['フジ'] },
    ]),
    { フジ: ['テストガA', 'テストガB'] },
  );
});

test('植物側の索引と軽量・詳細の訪花記録を重複なく足し、花の食害は加えない', () => {
  const existing = Object.freeze({ フジ: Object.freeze(['テストガA']) });
  const insects = [
    { name: 'テストガA', flowerVisitPlants: ['フジ（マメ科）'] },
    { name: 'テストガB', hostPlantsDetailed: [{ name: 'フジ', lifeStage: '成虫', plantPart: '花' }] },
    { name: 'ルリマルノミハムシ', hostPlantsDetailed: [
      { name: 'ミソハギ', lifeStage: '成虫', plantPart: '花', notes: 'ミソハギの花の食害を確認した' },
      { name: 'チダケサシ', lifeStage: '成虫', plantPart: '花', isFlowerVisit: false },
    ] },
  ];
  assert.deepEqual(buildFlowerVisitMap(insects, existing), { フジ: ['テストガA', 'テストガB'] });
  assert.deepEqual(existing, { フジ: ['テストガA'] });
});
