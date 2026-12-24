import test from 'node:test';
import assert from 'node:assert/strict';

import { mergePlantEntries } from '../src/utils/plantListMerge.js';
import { normalizePlantKey, normalizePlantName } from '../src/utils/plantNameUtils.js';

test('normalizePlantKey strips trailing question marks used as notes', () => {
  assert.equal(normalizePlantKey('ヤブニッケイ？'), 'ヤブニッケイ');
  assert.equal(normalizePlantKey('ヤブニッケイ?'), 'ヤブニッケイ');
});

test('normalizePlantName strips trailing question marks used as notes', () => {
  assert.equal(normalizePlantName('ヤブニッケイ？'), 'ヤブニッケイ');
  assert.equal(normalizePlantName('ヤブニッケイ?'), 'ヤブニッケイ');
});

test('family-qualified groups stay separate from each other and generic plants', () => {
  const hostPlants = {
    イネ科植物: ['A'],
    ウリ科植物: ['B'],
    ウコギ科植物: ['C'],
    アブラナ科野菜: ['D'],
    野菜: ['E'],
  };
  assert.deepEqual(mergePlantEntries({ hostPlants }), hostPlants);
});

test('family labels qualify unnamed groups but can be dropped before specific taxa', () => {
  for (const normalize of [normalizePlantKey, normalizePlantName]) {
    for (const name of ['イネ科植物', 'アブラナ科野菜', 'マツ科各種', 'マメ科牧草',
      'イネ科穀物全般', 'イネ科雑草', 'バラ科の木', 'ウリ科の栽培種']) {
      assert.equal(normalize(name + '？'), name);
    }
    assert.equal(normalize('イネ科植物（イネ科）'), 'イネ科植物');
    assert.equal(normalize('イネ科のススキ'), 'ススキ');
    assert.equal(normalize('コミカンソウ科のキールンカンコノキ'), 'キールンカンコノキ');
  }
  assert.equal(normalizePlantKey('モクセイ科ソケイ属'), 'ソケイ属');
});
