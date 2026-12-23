import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import Papa from 'papaparse';
import { normalizeHostRecord } from '../src/utils/hostRecord.js';
import { getPlantRecordRole, isFlowerVisitRecord } from '../src/utils/flowerVisitPlants.js';
import { convertNormalizedDataToStandardFormat } from '../src/utils/normalizedDataParser.js';
import { buildFlowerVisitPlantDataset, buildHostPlantDataset } from '../scripts/lib/dataLiteBuilders.mjs';

const csv = (name) => Papa.parse(fs.readFileSync(new URL('../normalized_data/' + name, import.meta.url), 'utf8'),
  { header: true, skipEmptyLines: true }).data;

test('affirmative flower-part host association is distinct from an adult flower visit', () => {
  const base = { lifeStage: '成虫', plantPart: '花' };
  assert.equal(isFlowerVisitRecord({ ...base, notes: '本種は寄主の花部に寄生' }), false);
  assert.equal(isFlowerVisitRecord({ ...base, notes: '寄主の花部に寄生した。' }), false);
  assert.equal(isFlowerVisitRecord({ ...base, notes: '寄主の花部に寄生するか不明' }), true);
  assert.equal(isFlowerVisitRecord({ ...base, notes: '寄主の花部に寄生しない。花で吸蜜した' }), true);
  assert.equal(isFlowerVisitRecord({ ...base, notes: '花で吸蜜' }), true);
  assert.equal(isFlowerVisitRecord({ ...base, plantPart: '新梢・花茎', notes: '新梢または花茎に寄生' }), false);
});

test('Miyazaki 1971 p146 Carolinaia floris flower-part hosts remain host links in both reverse datasets', () => {
  const hosts = csv('hostplants.csv');
  const targets = hosts.filter((record) => [
    'host-aphid-original-20261223-21356-01',
    'host-aphid-original-20261223-21356-02',
  ].includes(record.record_id));
  assert.equal(targets.length, 2);
  assert.deepEqual(targets.map(record => record.plant_name).sort(), ['イグサ', 'オオカサスゲ']);
  for (const raw of targets) {
    assert.equal(raw.insect_id, 'species-21356');
    assert.equal(raw.reference, 'miyazaki-1971-macrosiphini p.146');
    assert.equal(raw.plant_part, '花');
    assert.equal(raw.life_stage, '成虫');
    assert.match(raw.notes, /本種は寄主の花部に寄生|寄主の花部に寄生$/);
    const record = normalizeHostRecord(raw);
    assert.equal(record.plantPart, '花');
    assert.equal(record.lifeStage, '成虫');
    assert.equal(record.isFlowerVisit, false);
    assert.equal(getPlantRecordRole(record), 'host');
  }
  const sourceInsects = csv('insects.csv').filter(row => row.insect_id === 'species-21356');
  assert.equal(sourceInsects.length, 1);
  const converted = convertNormalizedDataToStandardFormat(sourceInsects, targets, []);
  const insect = Object.values(converted).flat().find(row => row.id === 'species-21356');
  assert.ok(insect);
  assert.equal(insect.hostPlantsDetailed.length, 2);
  assert.ok(insect.hostPlantsDetailed.every(row => getPlantRecordRole(row) === 'host'));
  const reverse = buildHostPlantDataset([insect]).hostPlantsMap;
  const flowers = buildFlowerVisitPlantDataset([insect]);
  for (const raw of targets) {
    assert.deepEqual(reverse[raw.plant_name], [insect.name]);
    assert.ok(!(flowers[raw.plant_name] || []).includes(insect.name));
  }
});
