import test from 'node:test';
import assert from 'node:assert/strict';
import { repairLatinBinomial, resolvePlantDetail, sanitizePlantParam } from '../src/utils/plantRouteName.js';

test('URLの植物名の前後に付いた空白・引用符・ダッシュだけを取り除く', () => {
  assert.equal(sanitizePlantParam(' “クヌギ” '), 'クヌギ');
  assert.equal(sanitizePlantParam("--'クヌギ'–—−"), 'クヌギ');
  assert.equal(sanitizePlantParam('クヌギ（ブナ科）'), 'クヌギ（ブナ科）');
  assert.equal(sanitizePlantParam('Capparis micracantha-henryi'), 'Capparis micracantha-henryi');
  assert.equal(sanitizePlantParam(''), '');
});

test('空白の抜けた学名を、属名らしい語尾の後で区切る', () => {
  assert.equal(repairLatinBinomial('Capparisheyncana'), 'Capparis heyncana');
  assert.equal(repairLatinBinomial('Faguscrenata'), 'Fagus crenata');
  // 空白のある学名・和名・小文字だけの語はそのまま使う
  for (const name of ['Capparis heyncana', 'クヌギ', 'quercus']) assert.equal(repairLatinBinomial(name), name);
});

test('植物の詳細を、植物名・別名・注記付きの植物名で探し、なければ科名の注記を除いて探し直す', () => {
  const plantDetails = {
    クヌギ: { family: 'ブナ科', aliases: ['ツルバミ'] },
    コナラ: { family: 'ブナ科', aliasNames: new Set(['ホウソ']) },
    'サクラ（総称）': { family: 'バラ科' },
    'Rosa (園芸種)': { family: 'バラ科' },
  };
  const resolve = (name) => {
    const { detail, canonical } = resolvePlantDetail(plantDetails, name);
    assert.equal(detail, canonical ? plantDetails[canonical] : null);
    return canonical;
  };
  assert.deepEqual(['クヌギ', 'ツルバミ', 'ホウソ', 'サクラ', 'Rosa'].map(resolve), ['クヌギ', 'クヌギ', 'コナラ', 'サクラ（総称）', 'Rosa (園芸種)']);
  assert.deepEqual(['ツルバミ（ブナ科）', 'ブナ科のコナラ'].map(resolve), ['クヌギ', 'コナラ']);
  assert.equal(resolve('サク'), '');
});
