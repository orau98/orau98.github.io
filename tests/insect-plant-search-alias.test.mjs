import test from 'node:test';
import assert from 'node:assert/strict';
import { INSECT_PLANT_QUERY_ALIASES, PLANT_QUERY_ALIASES, filterBySearchQuery, parseSearchQuery } from '../src/utils/searchQuery.js';
const rows = [
  { id: 'a', fields: ['アオスジアゲハ', 'クスノキ', 'graphium sarpedon'] },
  { id: 'b', fields: ['サクラコブアブラムシ', 'ヤマザクラ', 'tuberocephalus sakurae'] },
  { id: 'c', fields: ['クリオオアブラムシ', 'クリ', 'クヌギ', 'lachnus tropicalis'] },
  { id: 'd', fields: ['ブナ科'] },
  { id: 'e', fields: ['ドングリ'] },
  { id: 'f', fields: ['クスノキ', 'クリ'] },
];
const matches = (query, aliases = INSECT_PLANT_QUERY_ALIASES) =>
  filterBySearchQuery(rows, parseSearchQuery(query, aliases), (row) => row.fields).map(row => row.id);
test('established plant spelling aliases also work in insect queries without broad acorn expansion', () => {
  for (const [a, b] of [['桜','サクラ'], ['楠','クスノキ'], ['栗','クリ'], ['樟','クスノキ']]) {
    assert.deepEqual(matches(a), matches(b));
    assert.ok(matches(a).length > 0);
  }
  assert.deepEqual(matches('楠 栗'), ['f']);
  assert.deepEqual(matches('Ｇｒａｐｈｉｕｍ　ｓａｒｐｅｄｏｎ'), ['a']);
  assert.deepEqual(matches('くすのき'), ['a','f']);
  assert.deepEqual(matches('ドングリ'), ['e']);
  assert.deepEqual(matches('ドングリ', PLANT_QUERY_ALIASES), ['d','e']);
  for (const word of ['constructor','__proto__','toString']) assert.deepEqual(matches(word), []);
});
