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
  // 調査で初めて現れた植物にも、分類補完の段階で自身の和名が登録される。
  assert.deepEqual(result.plantDetails.ブナ.aliases, ['ブナ']);
  assert.deepEqual(
    collectPlantPageNames(result.hostPlantsMap, result.plantDetails).sort(),
    ['タカノツメ', 'トウガラシ', 'サクラ', 'ブナ'].sort(),
  );
});

test('別名と標準名をまたぐ昆虫記録・解説・植物相調査を一つの植物詳細にまとめる', () => {
  const ylist = {
    plants: { コナラ: { aliases: ['ハハソ'], familyJp: 'ブナ科', scientificName: 'Quercus serrata' } },
    aliasToCanonical: { ハハソ: 'コナラ' },
  };
  const snapshot = structuredClone(ylist);
  const result = buildHostPlantDataset([
    insect('ルリガ', { name: 'ハハソ' }, { name: 'コナラ' }),
    insect('アオガ', { name: 'コナラ' }),
    insect('シロガ', { name: 'ハハソ', observationType: '採集植物' }),
    insect('キガ', { name: 'ハハソ', plantPart: '枯葉' }),
  ], ylist, [{ plant_name: 'ハハソ', habit: '落葉高木' }], [{
    plant_name: 'コナラ', record_id: 'r2', locality: '青森', survey_year: '2025',
    reference: '調査報告', source_url: 'https://example.org/record',
  }]);

  assert.deepEqual(result.hostPlantsMap, { コナラ: ['アオガ', 'ルリガ'] });
  assert.deepEqual(result.deadLeafPlants, { コナラ: ['キガ'] });
  assert.deepEqual(Object.keys(result.plantDetails), ['コナラ']);
  const detail = result.plantDetails.コナラ;
  assert.deepEqual(detail.collectionInsects, ['シロガ']);
  assert.equal(detail.profile.sourcePlantName, 'ハハソ');
  assert.equal(detail.profile.habit, '落葉高木');
  assert.equal(detail.floraOccurrences[0].id, 'r2');
  assert.equal(detail.scientificName, 'Quercus serrata');
  assert.equal(result.aliasToCanonical.ハハソ, 'コナラ');
  assert.deepEqual(collectPlantPageNames(result.hostPlantsMap, result.plantDetails), ['コナラ']);
  assert.deepEqual(ylist, snapshot);
});

test('調査記録だけの植物は別名の参照先ではなく自身のYList分類を使う', () => {
  const { plantDetails } = buildHostPlantDataset([], {
    aliasToCanonical: { ゴヨウマツ: 'ヒメコマツ' },
    plants: {
      ゴヨウマツ: { orderJp: 'マツ目', scientificName: 'Pinus parviflora' },
      ヒメコマツ: { orderJp: 'マツ目', scientificName: 'Pinus parviflora var. parviflora' },
    },
  }, [], [{
    plant_name: 'ゴヨウマツ', scientific_name: 'Pinus parviflora', record_id: 'r3',
    locality: '青森', survey_year: '2025', reference: '調査報告',
    source_url: 'https://example.org/record',
  }]);
  assert.equal(plantDetails.ゴヨウマツ.order, 'マツ目');
  assert.equal(plantDetails.ゴヨウマツ.scientificName, 'Pinus parviflora');
  assert.equal(plantDetails.ヒメコマツ, undefined);
});
