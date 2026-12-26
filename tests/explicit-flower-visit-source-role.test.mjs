import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeHostRecord } from '../src/utils/hostRecord.js';
import { getPlantRecordRole, isFlowerVisitRecord, buildFlowerVisitMap } from '../src/utils/flowerVisitPlants.js';
import { getUsageLabel } from '../src/utils/hostPlantUsage.js';
import { buildInsectStructuredData } from '../src/utils/speciesStructuredData.js';
import { buildPlantDisplayData } from '../src/utils/insectCardData.js';
import { buildFlowerVisitPlantDataset, buildHostPlantDataset } from '../scripts/lib/dataLiteBuilders.mjs';
import { getPlantInsectUsage } from '../scripts/lib/plantUsage.mjs';
import { buildPlantPath } from '../src/utils/siteTaxonomy.js';
import { buildInsectPath } from '../src/utils/insectSlug.js';

const make = (observation_type, life_stage = '', plant_part = '花', notes = '') =>
  normalizeHostRecord({ plant_name: 'ボタンヅル', plant_family: 'キンポウゲ科',
    observation_type, life_stage, plant_part, reference: 'source', notes });

test('explicit flower visit records preserve unreported stage and cannot be overwritten by a stale false cache', () => {
  const record = make('訪花');
  assert.equal(record.lifeStage, '');
  assert.equal(record.observationType, '訪花');
  assert.equal(record.isFlowerVisit, true);
  assert.equal(getPlantRecordRole(record), 'flower');
  assert.equal(isFlowerVisitRecord({ ...record, isFlowerVisit: false }), true);
  assert.equal(isFlowerVisitRecord({ name: 'ボタンヅル', observation_type: '訪花', plant_part: '花', life_stage: '' }), true);
  assert.equal(getUsageLabel(record, false), '');
  assert.equal(getUsageLabel(record, true), '');
});

test('legacy inference and explicit nonfeeding/affirmative flower tissue associations keep their roles', () => {
  assert.equal(getPlantRecordRole(make('野外（国内）')), 'host');
  assert.equal(getPlantRecordRole(make('野外（国内）', '成虫')), 'flower');
  assert.equal(getPlantRecordRole(make('野外（国内）', '成虫', '花梗')), 'host');
  for (const type of ['採集植物', '産卵植物', '摂食未確認']) {
    const collection = make(type);
    assert.equal(getPlantRecordRole({ ...collection, isFlowerVisit: true }), 'collection');
  }
  for (const note of ['花弁を摂食した', '花への食害を確認した', '寄主の花部に寄生した。']) {
    assert.equal(getPlantRecordRole(make('訪花', '', '花', note)), 'host');
    assert.equal(getPlantRecordRole(make('野外（国内）', '成虫', '花', note)), 'host');
  }
  assert.equal(getPlantRecordRole(make('訪花', '', '花', '花の食害は確認できなかった')), 'flower');
});

test('explicit stage-unknown visit is only a flower reverse association and never a food-web claim', () => {
  const insect = { id: 'fixture-explicit-visit', name: 'テスト甲虫', type: 'beetle', scientificName: 'Genus species',
    hostPlants: ['ボタンヅル'], hostPlantsDetailed: [make('訪花')] };
  assert.deepEqual(buildPlantDisplayData(insect), { hostNames: [], flowerNames: ['ボタンヅル'] });
  assert.deepEqual(getPlantInsectUsage(insect, 'ボタンヅル', s => s), { host: false, flower: true, deadLeaf: false });
  assert.deepEqual(buildHostPlantDataset([insect]).hostPlantsMap, {});
  assert.deepEqual(buildFlowerVisitPlantDataset([insect]), { ボタンヅル: ['テスト甲虫'] });
  assert.deepEqual(buildFlowerVisitMap([insect]), { ボタンヅル: ['テスト甲虫'] });
  const schema = buildInsectStructuredData(insect);
  assert.ok(!schema.hasEcologicalInteraction?.some(x => x.participantOrganism?.name === 'ボタンヅル' && /feed|eat|host/i.test(JSON.stringify(x.interactionType))));
  for (const [locale, prefix] of [['ja', ''], ['en', '/en']]) {
    assert.equal(decodeURI(buildPlantPath('ボタンヅル', locale)), prefix + '/plant/ボタンヅル/');
    assert.equal(decodeURI(buildInsectPath(insect, locale)), prefix + '/beetle/テスト甲虫/');
  }
});
