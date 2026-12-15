import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInsectNameIndex } from '../src/utils/insectNameIndex.js';

test('a name-only plant record cannot spread to the second beetle ID', () => {
  const name = 'ニホンケブカサルハムシ';
  const beetle = { id: 'species-H507', name, hostPlants: ['ソメイヨシノ'] };
  const other = { id: 'species-H935', japaneseName: name };
  for (const insects of [[beetle, other, beetle], [other, beetle]]) {
    const { uniqueIdByName, nameById } = buildInsectNameIndex(insects);
    assert.equal(uniqueIdByName.get(name), null);
    assert.equal(nameById.get(beetle.id), name);
    assert.equal(nameById.get(other.id), name);
  }
});

test('unique names and repeated rows for one ID still resolve', () => {
  const row = { japaneseName: ' ウスバフユシャク ', id: 'species-1' };
  const { uniqueIdByName } = buildInsectNameIndex([row, row, null, {}, { name: 'ミノムシ' }]);
  assert.deepEqual([...uniqueIdByName], [['ウスバフユシャク', 'species-1'], ['ミノムシ', 'ミノムシ']]);
});
