import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInsectLookup,
  buildPlantInsectMeta,
  buildVisitedPlantsByInsect,
  buildVisitorsByPlant,
  getInsectPlantItems,
  getPlantInsects,
  hasFlowerVisitForPlant,
  hasLarvalHostForPlant,
  normalizeNetworkPlantName,
} from '../src/utils/foodWebRecords.js';

const host = (name, extra) => ({ name, lifeStage: '幼虫', ...extra });
const visit = (name, extra) => ({ name, lifeStage: '成虫', plantPart: '花', ...extra });

const plantInsectsOf = ({ currentPlantName, plantInsects, allInsects = [], hostPlantsMap = {}, flowerVisitPlants = {} }) =>
  [...buildPlantInsectMeta({
    currentPlantName,
    plantInsects,
    allInsects,
    hostPlantsMap,
    insectLookup: buildInsectLookup(allInsects),
    visitorsByPlant: buildVisitorsByPlant(flowerVisitPlants, allInsects),
  })].map(([name, { hasHost, hasFlowerVisit }]) => [name, hasHost, hasFlowerVisit]);

test('図の植物名は、括弧の注記と「〜の花」のような部位を落としてそろえる', () => {
  assert.equal(normalizeNetworkPlantName('クヌギ（ブナ科）'), 'クヌギ');
  assert.equal(normalizeNetworkPlantName('コナラ(栽培)の葉'), 'コナラ');
  assert.equal(normalizeNetworkPlantName('ヒメジョオンの花と葉'), 'ヒメジョオン');
});

test('採集しただけの植物、枯れ葉、植物でない対象は、食草にも訪花にも数えない', () => {
  const insect = {
    name: 'ア',
    hostPlantsDetailed: [
      host('クヌギ', { observationType: '採集植物' }),
      visit('ススキ', { observationType: '採集植物' }),
      host('コナラ', { plantPart: '枯れ葉' }),
      host('シイタケ'),
      visit('シイタケ'),
    ],
  };
  const visitorsByPlant = buildVisitorsByPlant(undefined, [insect]);
  assert.equal(visitorsByPlant.size, 0);
  assert.deepEqual(getInsectPlantItems(insect, new Map()).plantOrder, []);
  for (const { name } of insect.hostPlantsDetailed) {
    assert.equal(hasLarvalHostForPlant(insect, name), false, name);
    assert.equal(hasFlowerVisitForPlant(insect, name, visitorsByPlant), false, name);
  }
});

test('同じ植物に食草と訪花の記録があれば、両方の関係になる', () => {
  const insect = { name: 'ア', hostPlantsDetailed: [host('クサギ（シソ科）', { plantPart: '葉' }), visit('クサギ')] };
  const { hostItems, flowerItems, plantOrder } = getInsectPlantItems(insect, new Map());
  assert.deepEqual(hostItems, [{ name: 'クサギ', part: '葉' }]);
  assert.deepEqual(flowerItems, [{ name: 'クサギ', part: '花' }]);
  assert.deepEqual(plantOrder, ['クサギ']);
  assert.deepEqual(plantInsectsOf({ currentPlantName: 'クサギ', allInsects: [insect] }), [['ア', true, true]]);
});

test('部位は part・organ・site・parasiticPart・plantPart の順で、先に入っているものを使う', () => {
  const fields = ['part', 'organ', 'site', 'parasiticPart', 'plantPart'];
  const hostPlantsDetailed = fields.map((_, start) => ({
    name: 'クヌギ',
    ...Object.fromEntries(fields.slice(start).map((field) => [field, `${field}の値`])),
  }));
  const { hostItems } = getInsectPlantItems({ name: 'ア', hostPlantsDetailed }, new Map());
  assert.deepEqual(hostItems.map(({ part }) => part), fields.map((field) => `${field}の値`));
});

test('1つの文字列につないだ食草は、どの区切り文字でも1種ずつに分ける', () => {
  const insect = { name: 'ア', hostPlants: 'クヌギ;コナラ；クリ、カシワ，ブナ, シイ' };
  assert.deepEqual(getInsectPlantItems(insect, new Map()).plantOrder, ['クヌギ', 'コナラ', 'クリ', 'カシワ', 'ブナ', 'シイ']);
  assert.equal(hasLarvalHostForPlant(insect, 'シイ'), true);
});

test('昆虫の植物は、自分の記録、訪花データの順に並ぶ', () => {
  const visitedPlantsByInsect = buildVisitedPlantsByInsect({ 'ヤブガラシ（ブドウ科）': ['ア'], クサギ: ['ア', 'イ'], 不明: ['ア'] });
  const insect = { name: 'ア', hostPlantsDetailed: [host('クサギ')] };
  const { hostItems, flowerItems, plantOrder } = getInsectPlantItems(insect, visitedPlantsByInsect);
  assert.deepEqual(plantOrder, ['クサギ', 'ヤブガラシ']);
  assert.deepEqual(hostItems.map(({ name }) => name), ['クサギ']);
  assert.deepEqual(flowerItems.map(({ name }) => name), ['ヤブガラシ', 'クサギ']);
});

test('植物のページの昆虫は、渡された昆虫、食草の一覧、訪花の一覧の順に並び、食草・訪花の別は合わせる', () => {
  assert.deepEqual(plantInsectsOf({
    currentPlantName: 'クサギ（シソ科）',
    plantInsects: [{ name: 'エ', hasHost: true, hasFlowerVisit: false }, { name: 'ウ', hasHost: false, hasFlowerVisit: true }],
    hostPlantsMap: { クサギ: ['イ', 'ウ'] },
    flowerVisitPlants: { クサギ: ['ア', 'イ'] },
  }), [['エ', true, false], ['ウ', true, true], ['イ', true, true], ['ア', false, true]]);
});

test('どの一覧にも無い植物名では、全種の記録から昆虫を探す', () => {
  const allInsects = [
    { name: 'ア', hostPlantsDetailed: [host('クサギの葉')] },
    { name: 'イ', hostPlants: ['ハギ'] },
    { name: 'ウ', hostPlants: ['クサギ'] },
  ];
  assert.deepEqual(plantInsectsOf({ currentPlantName: 'クサギ', allInsects }), [['ア', true, false], ['ウ', true, false]]);
  assert.deepEqual(plantInsectsOf({ currentPlantName: 'クサギ', allInsects, hostPlantsMap: { クサギ: ['ウ'] } }), [['ウ', true, false]]);
});

test('植物を使う昆虫からは、種の記録で関係を確かめられないものを除き、種のデータが無い名前は残す', () => {
  const allInsects = [
    { name: 'ア', hostPlantsDetailed: [host('クサギ')] },
    { name: 'イ', hostPlantsDetailed: [host('ハギ')] },
    { name: 'エ', hostPlantsDetailed: [visit('クサギ')] },
  ];
  assert.deepEqual(getPlantInsects('クサギ', {
    hostPlantsMap: { クサギ: ['ア', 'イ', 'ウ'] },
    visitorsByPlant: buildVisitorsByPlant({}, allInsects),
    insectLookup: buildInsectLookup(allInsects),
  }), ['ア', 'ウ', 'エ']);
});
