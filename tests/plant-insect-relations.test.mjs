import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizePlantKey } from '../src/utils/plantNameUtils.js';
import { classifyPlantInsects, collectPlantRelationMembers, countInsectsInBoth } from '../src/utils/plantInsectRelations.js';

const ROLES = { hasHost: '食草', hasFlowerVisit: '訪花', hasDeadLeaves: '枯れ葉', hasCollection: '採集' };

const classify = (allInsects, { targetNames = ['クヌギ', 'ツルバミ'], collectionInsects, ...maps } = {}) => {
  const normalizedTargets = new Set(targetNames.map(normalizePlantKey));
  const relationMembers = collectPlantRelationMembers({ allInsects, collectionInsects, normalizedTargets, ...maps });
  return classifyPlantInsects(allInsects, { targetNames, normalizedTargets, relationMembers, locale: 'ja' });
};
// { 和名: 関係の一覧 } にして読む
const readRoles = (insects) => Object.fromEntries(insects.map((insect) => [
  insect.name, Object.keys(ROLES).filter((flag) => insect[flag]).map((flag) => ROLES[flag]).join('・'),
]));

test('利用記録にこの植物があれば記録だけで関係を決め、なければ植物名の一覧で決める', () => {
  const insects = [
    { id: 'a', name: '記録で食草', hostPlantsDetailed: [{ name: 'クヌギ（ブナ科）' }], flowerVisitPlants: ['クヌギ'] },
    { id: 'b', name: '記録で訪花', hostPlantsDetailed: [{ name: 'クヌギ', lifeStage: '成虫', plantPart: '花' }], hostPlants: ['クヌギ'] },
    { id: 'c', name: '別の植物の記録', hostPlantsDetailed: [{ name: 'コナラ' }], hostPlants: ['クヌギ(ブナ科)'] },
    { id: 'd', name: '一覧の文字列', hostPlants: 'コナラ、ツルバミ；カシワ' },
    { id: 'e', name: '関係なし', hostPlants: ['コナラ'] },
  ];
  const classified = classify(insects, { hostPlants: { クヌギ: ['記録で訪花'] } });
  assert.deepEqual(readRoles(classified), { 記録で食草: '食草', 記録で訪花: '訪花', 別の植物の記録: '食草', 一覧の文字列: '食草' });
  assert.deepEqual(classified.map((insect) => insect.id), ['a', 'b', 'c', 'd']);
  assert.ok(classified.every((insect) => insect.path.includes(encodeURIComponent(insect.name))));
});

test('植物ごとの索引にある昆虫も、この植物の別名で載っているものまで加える', () => {
  const insects = [{ id: 'a', name: '食草の虫' }, { id: 'b', name: '訪花の虫' }, { id: 'c', name: '枯れ葉の虫' }];
  assert.deepEqual(readRoles(classify(insects, {
    hostPlants: { 'クヌギ（ブナ科）': ['食草の虫'], コナラ: ['訪花の虫'] },
    flowerVisitPlants: { ツルバミ: [' 訪花の虫 ', '食草の虫'] },
    deadLeafPlants: { クヌギ: ['枯れ葉の虫', '一覧にいない虫'] },
  })), { 食草の虫: '食草・訪花', 訪花の虫: '訪花', 枯れ葉の虫: '枯れ葉' });
});

test('同じ和名の昆虫が2種いる名前は、索引の記録をどちらにも付けない', () => {
  const insects = [{ id: 'a', name: '同名' }, { id: 'b', name: '同名' }, { id: 'c', name: '別名' }];
  assert.deepEqual(readRoles(classify(insects, { hostPlants: { クヌギ: ['同名', '別名'] } })), { 別名: '食草' });
});

test('採集植物の昆虫は、植物名の一覧だけでは食草にせず、索引にあれば食草も残す', () => {
  const insects = [{ id: 'a', name: '採集だけ', hostPlants: ['クヌギ'] }, { id: 'b', name: '食草も', hostPlants: ['クヌギ'] }];
  assert.deepEqual(readRoles(classify(insects, {
    collectionInsects: ['採集だけ', '食草も'], hostPlants: { クヌギ: ['食草も'] },
  })), { 採集だけ: '採集', 食草も: '食草・採集' });
});

test('採集記録の出典と種類は、重複をまとめて付ける', () => {
  const record = (reference) => ({ name: 'クヌギ', observationType: '採集植物', reference });
  const [insect] = classify([{ id: 'a', name: '採集', hostPlantsDetailed: [record('文献A; 文献B'), record('文献B；文献C'), { name: 'クヌギ', reference: '食草の文献' }] }]);
  assert.deepEqual(readRoles([insect]), { 採集: '食草・採集' });
  assert.deepEqual(insect.collectionReferences, ['文献A', '文献B', '文献C']);
  assert.deepEqual(insect.collectionObservationTypes, ['採集植物']);
});

test('食草と訪花の両方に載る昆虫は、IDで重複を除いて数える', () => {
  const [a, b, c] = [{ id: 'a', name: '同名' }, { id: 'b', name: '同名' }, { japaneseName: 'IDなし' }];
  assert.equal(countInsectsInBoth([a, a, b, c], [a, c, {}]), 2);
  assert.equal(countInsectsInBoth([a, {}], [b, {}]), 0);
});
