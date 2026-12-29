import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import { normalizeHostRecord } from '../src/utils/hostRecord.js';
import { getPlantUsage, getSubstrateLabels, getPlantInsectUsage, uniqueInsects } from '../scripts/lib/plantUsage.mjs';

const normalizeName = (value) => String(value || '').replace(/[（(][^）)]*[）)]/g, '').trim();
const record = (plant_name, life_stage, plant_part) => normalizeHostRecord({ plant_name, life_stage, plant_part });

test('real Graphium records separate 17 hosts, 1 larval discovery and 8 adult flower entries', () => {
  const rows = Papa.parse(fs.readFileSync(new URL('../normalized_data/hostplants.csv', import.meta.url), 'utf8'), { header: true, skipEmptyLines: true }).data;
  const insect = { hostPlantsDetailed: rows.filter((row) => row.insect_id === 'species-20176').map(normalizeHostRecord) };
  const usage = getPlantUsage(insect);
  assert.equal(usage.hostPlants.length, 17);
  assert.deepEqual(usage.collectionPlants, ['ミカン科']);
  assert.ok(!usage.hostPlants.some(name => name.startsWith('ミカン科')));
  assert.equal(usage.flowerPlants.length, 8);
  for (const name of ['クスノキ', 'ホソバタブ', 'シロモジ', 'ポーポー']) {
    assert.ok(usage.hostPlants.includes(name));
  }
  assert.ok(!usage.hostPlants.includes('ヤブガラシ'));
  assert.ok(usage.flowerPlants.includes('ヤブガラシ'));
});

test('flower-only detail must not fall back to the legacy combined plant list', () => {
  const usage = getPlantUsage({ hostPlants: ['ヤブガラシ', '不明'], hostPlantsDetailed: [record('ヤブガラシ', '成虫', '花')] });
  assert.deepEqual(usage, { hostPlants: [], flowerPlants: ['ヤブガラシ'], deadLeafPlants: [] });
});

test('stage uncertainty, adult leaf feeding and larval flower feeding are not relabeled adult visits', () => {
  const rows = [record('ガマズミ', '', '花'), record('クヌギ', '成虫', '葉'), record('サクラ', '幼虫', '花'), record('トベラ', '成虫', '花梗')];
  assert.equal(getPlantUsage({ hostPlantsDetailed: rows }).hostPlants.length, 4);
  assert.equal(getPlantUsage({ hostPlantsDetailed: rows }).flowerPlants.length, 0);
  assert.equal(rows[0].lifeStage, '');
});

test('reverse lookup deduplicates insects but retains both plant relations', () => {
  const insect = { id: 'dual', hostPlantsDetailed: [record('サクラ', '幼虫', '葉'), record('サクラ', '成虫', '花'), record('サクラ', '成虫', '花')] };
  assert.equal(uniqueInsects([insect, insect]).length, 1);
  assert.deepEqual(getPlantInsectUsage(insect, 'サクラ(バラ科)', normalizeName), { host: true, flower: true, deadLeaf: false });
  assert.deepEqual(getPlantInsectUsage(insect, 'クヌギ', normalizeName), { host: false, flower: false, deadLeaf: false });
});

test('legacy-only records and existing substrate associations remain available', () => {
  assert.deepEqual(getPlantUsage({ hostPlants: 'クヌギ; コナラ; クヌギ; 不明' }).hostPlants, ['クヌギ', 'コナラ']);
  const insect = { hostPlantsDetailed: [
    record('枯木', '幼虫', '材部'), record('アダン', '幼虫', '枯れ葉'), record('アダン', '幼虫', '葉'),
  ] };
  assert.deepEqual(getPlantUsage(insect).hostPlants, ['アダン']);
  assert.deepEqual(getSubstrateLabels(insect), ['枯木（材部）', 'アダン（枯れ葉）']);
  const deadLeafOnly = { hostPlantsDetailed: [record('シマグワ', '幼虫', '枯れ葉')] };
  assert.deepEqual(getPlantInsectUsage(deadLeafOnly, 'シマグワ', normalizeName), { host: false, flower: false, deadLeaf: true });
});

// Existing data includes a collective family name transformed into a page key.
test('reverse lookup accepts an already normalized legacy page key', () => {
  const normalize = (value) => value === 'バラ科の木' ? '木(バラ科)' : value.replace('(バラ科)', '');
  const insect = { hostPlantsDetailed: [record('バラ科の木', '幼虫', '')] };
  assert.deepEqual(getPlantInsectUsage(insect, '木(バラ科)', normalize), { host: true, flower: false, deadLeaf: false });
});
