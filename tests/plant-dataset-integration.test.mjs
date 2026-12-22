import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildFlowerVisitPlantDataset,
  buildHostPlantDataset,
  collectPlantPageNames,
} from '../scripts/lib/dataLiteBuilders.mjs';

const insect = (name, ...hostPlantsDetailed) => ({ name, hostPlantsDetailed });

test('同じ植物の食草・採集・枯葉・訪花を混ぜず、食草の重複を除く', () => {
  const name = 'コナラ';
  const insects = [
    insect('甲', { name }, { name }),
    insect('乙', { name, observationType: '採集植物' }),
    insect('丙', { name, plantPart: '枯葉' }),
    insect('丁', { name, plantPart: '花', lifeStage: '成虫' }),
  ];
  const result = buildHostPlantDataset(insects);
  assert.deepEqual(result.hostPlantsMap, { コナラ: ['甲'] });
  assert.deepEqual(result.deadLeafPlants, { コナラ: ['丙'] });
  assert.deepEqual(result.plantDetails[name].collectionInsects, ['乙']);
  assert.deepEqual(buildFlowerVisitPlantDataset(insects), { コナラ: ['丁'] });
});

test('科別に同名植物を分け、採集のみの植物と調査記録のページも残す', () => {
  const result = buildHostPlantDataset([
    insect('甲', { name: 'タカノツメ', family: 'ウコギ科' }),
    insect('乙', { name: 'タカノツメ', family: 'ナス科' }),
    insect('丙', { name: 'サクラ', observationType: '採集植物' }),
  ], {}, [], [{
    plant_name: 'ブナ', scientific_name: 'Fagus crenata', record_id: 'r1',
    locality: '青森', survey_year: '2025', reference: '調査報告',
    source_url: 'https://example.org/record',
  }]);
  assert.deepEqual(result.hostPlantsMap, { タカノツメ: ['甲'], トウガラシ: ['乙'] });
  assert.equal(result.plantDetails.ブナ.genus, 'Fagus');
  assert.deepEqual(
    collectPlantPageNames(result.hostPlantsMap, result.plantDetails).sort(),
    ['タカノツメ', 'トウガラシ', 'サクラ', 'ブナ'].sort(),
  );
});
