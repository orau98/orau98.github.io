import test from 'node:test';
import assert from 'node:assert/strict';
import { getPlantSourceDetails, getPlantSources, getUsageLabel, groupPlantsByName, splitGroupsByUsage } from '../src/utils/hostPlantUsage.js';

const record = (id, fields = {}) => ({ name: 'クヌギ', family: 'ブナ科', recordId: id, observationType: '野外（国内）', plantPart: '葉', lifeStage: '幼虫', reference: '', notes: '', ...fields });
const idsOf = (groups) => groups.map(({ name, records }) => [name, ...records.map(({ recordId }) => recordId)]);

test('同じ植物の記録は1つにまとめ、枯れ葉を利用した記録だけは別の資源として分ける', () => {
  const groups = groupPlantsByName([record('a'), record('b', { plantPart: '枯葉' }), record('c', { plantPart: '花' }), record('d', { name: 'コナラ' })]);
  assert.deepEqual(groups.map(({ resourceType }) => resourceType), ['plant', 'substrate', 'plant']);
  assert.deepEqual(idsOf(groups), [['クヌギ', 'a', 'c'], ['クヌギ', 'b'], ['コナラ', 'd']]);
});

test('食草と訪花の両方の記録がある植物は両方の一覧に入れ、記録はそれぞれに分ける', () => {
  const { hostGroups, flowerGroups, resourceGroups } = splitGroupsByUsage(groupPlantsByName([
    record('host'), record('flower', { lifeStage: '成虫', plantPart: '花' }), record('wood', { name: '枯れ木', plantPart: '' }),
  ]));
  assert.deepEqual(idsOf(hostGroups), [['クヌギ', 'host']]);
  assert.deepEqual(idsOf(flowerGroups), [['クヌギ', 'flower']]);
  assert.deepEqual(idsOf(resourceGroups), [['枯れ木', 'wood']]);
});

test('利用のしかたは、訪花では空にし、幼虫の段階は書かない', () => {
  assert.equal(getUsageLabel(record('a', { lifeStage: '成虫', plantPart: '花' })), '');
  assert.equal(getUsageLabel(record('a')), '');
  assert.equal(getUsageLabel(record('a', { observationType: '後食', lifeStage: '成虫' })), '成虫・後食');
  assert.equal(getUsageLabel(record('a', { observationType: '後食', lifeStage: '成虫' }), true), 'Adult / Adult feeding');
  assert.equal(getUsageLabel(record('a', { lifeStage: '記載なし' })), '');
});

test('記録を出典ごとにまとめ、備考の該当頁は出典の側に出す', () => {
  const records = [
    record('a', { reference: '文献A; 文献B', notes: '葉裏に産卵する（該当頁 12、15）' }),
    record('b', { reference: '文献B', notes: '該当頁 7' }),
    record('c'),
  ];
  const sources = getPlantSources(records);
  assert.deepEqual(sources.map((source) => source.records.map(({ recordId }) => recordId)), [['a'], ['a', 'b'], ['c']]);
  // 出典も備考もない記録は省く
  assert.deepEqual(getPlantSourceDetails(sources).map(({ key, pages, notes }) => [key, pages, notes]), [
    [sources[0].key, '12、15', ['葉裏に産卵する']],
    [sources[1].key, '12、15、7', ['葉裏に産卵する']],
  ]);
});
