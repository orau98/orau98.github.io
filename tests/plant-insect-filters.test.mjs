import assert from 'node:assert/strict';
import test from 'node:test';
import {
  EMPTY_INSECT_FILTERS,
  buildPlantInsectEntries,
  countDetailFilters,
  filterPlantInsects,
  getInsectFilterOptions,
  getInsectGroups,
  switchInsectGroup,
} from '../src/utils/plantInsectFilters.js';

const insect = (name, type, familyJapanese, family, emergenceTime = '') =>
  ({ name, type, classification: { familyJapanese, family }, emergenceTime, _detail: false });
const groups = {
  withPhoto: [
    insect('蛾甲', 'moth', 'シャクガ科', 'Geometridae', '6〜7月'),
    insect('天牛甲', 'longhornbeetle', 'カミキリムシ科', 'Cerambycidae', '5〜6月'),
  ],
  withoutPhoto: [
    insect('蛾乙', 'moth', 'ヤガ科', 'Noctuidae', '6月'),
    insect('蛾丙', 'moth', 'シャクガ科', 'Geometridae', '10月'),
    insect('蛾丁', 'moth', 'ヤガ科', 'Noctuidae'),
  ],
};
const entries = buildPlantInsectEntries(groups);
const names = (filters) => filterPlantInsects(entries, { ...EMPTY_INSECT_FILTERS, ...filters }).map((entry) => entry.insect.name);

test('その植物の昆虫だけを、分類群・科・成虫の出現月・写真の組み合わせで絞り込む', () => {
  assert.deepEqual(names({}), ['蛾甲', '天牛甲', '蛾乙', '蛾丙', '蛾丁']);
  assert.deepEqual(names({ family: 'シャクガ科' }), ['蛾甲', '蛾丙']);
  assert.deepEqual(names({ month: 6 }), ['蛾甲', '天牛甲', '蛾乙']);
  assert.deepEqual(names({ group: 'moth', month: 6, photo: true }), ['蛾甲']);
  assert.deepEqual(names({ family: 'ヤガ科', month: 10 }), []);
  assert.deepEqual(getInsectGroups(entries).map(({ type }) => type), ['moth', 'longhornbeetle']);
  assert.equal(countDetailFilters({ group: 'moth', family: '', month: 6, photo: true }), 2);
  assert.equal(filterPlantInsects(buildPlantInsectEntries(groups, 'en'), { family: 'Geometridae' }).length, 2);
});

test('選択肢の種数は選んだときの結果と一致し、出現月の記録がない種の数も分かる', () => {
  const filters = { ...EMPTY_INSECT_FILTERS, group: 'moth', month: 6 };
  const options = getInsectFilterOptions(entries, filters);
  assert.deepEqual(options, {
    families: [['シャクガ科', 1], ['ヤガ科', 1]], months: [[6, 2], [7, 1], [10, 1]], photoCount: 1, undatedCount: 1,
  });
  for (const [family, count] of options.families) assert.equal(names({ ...filters, family }).length, count);
  for (const [month, count] of options.months) assert.equal(names({ ...filters, month }).length, count);
  assert.equal(getInsectFilterOptions(entries, EMPTY_INSECT_FILTERS).undatedCount, 0);
  // 選択中の条件は、0種になっても選択肢から消さない
  assert.deepEqual(getInsectFilterOptions(entries, { ...filters, family: 'タマムシ科' }).families.at(-1), ['タマムシ科', 0]);
});

test('分類群を切り替えると、そこに含まれない科の指定だけを外す', () => {
  const filters = { ...EMPTY_INSECT_FILTERS, family: 'シャクガ科', month: 6 };
  assert.deepEqual(switchInsectGroup(entries, filters, 'moth'), { ...filters, group: 'moth' });
  assert.deepEqual(switchInsectGroup(entries, filters, ''), filters);
  assert.deepEqual(switchInsectGroup(entries, filters, 'longhornbeetle'), { ...filters, group: 'longhornbeetle', family: '' });
});
