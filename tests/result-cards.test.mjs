import assert from 'node:assert/strict';
import test from 'node:test';
import { countFittingNames, getNameLineWidths } from '../src/utils/cardNameFit.js';
import { orderPlantsByQuery } from '../src/utils/insectCardData.js';
import { parseSearchQuery } from '../src/utils/searchQuery.js';

const oaks = ['クヌギ', 'アベマキ', 'カシワ', 'ミズナラ', 'コナラ', 'アラカシ', 'シラカシ', 'クリ'];
const moreLabel = (count) => `他${count}種`;

test('カードの植物名は「他N種」まで行に入る数だけ出し、1件も入らないときも1件目は省かない', () => {
  const count = (lineWidths, options) => countFittingNames(oaks, { lineWidths, moreLabel, ...options });
  // 390px の画面の1列（ラベルの右に約9.8字、2行目は約13.1字）
  assert.equal(count([9.8, 13.1], { max: 6 }), 5);
  assert.equal(count([9.8], { max: 6 }), 1);
  // 広い画面でも上限を超えない。全件が入れば「他N種」の幅は要らない
  assert.equal(count([100, 100], { max: 6 }), 6);
  assert.equal(countFittingNames(['コナラ', 'クヌギ'], { lineWidths: [6.6], moreLabel }), 2);
  assert.equal(countFittingNames(['コナラ', 'クヌギ'], { lineWidths: [6.6], total: 3, moreLabel }), 1);
  assert.equal(count([1, 1]), 1);
  assert.equal(countFittingNames([], { lineWidths: [10], moreLabel }), 0);
  // 幅がまだ分からないときは上限まで出す
  assert.equal(count(null, { max: 6 }), 6);
});

test('カードの植物名の改行は、日本語は行頭に来ない字を避け、学名は語の途中で分けない', () => {
  const fit = (names, lineWidths) => countFittingNames(names, { lineWidths, moreLabel: (count) => `+${count} more`, separator: ', ' });
  assert.equal(fit(['Quercus serrata', 'Quercus crispula'], [9.2, 9.6]), 2);
  assert.equal(fit(['Quercus serrata', 'Quercus crispula'], [9.2, 5]), 1);
  // 「シャ」を行の境目で分けないため、1行目に4字の幅があっても3字で折り返す
  assert.equal(countFittingNames(['アイウ', 'エシャ'], { lineWidths: [5.4, 1.9], moreLabel }), 2);
  assert.equal(countFittingNames(['アイウ', 'エシャ'], { lineWidths: [5.4, 1.8], moreLabel }), 1);
});

test('カードで名前に使える行の幅は、ラベルと余白を除いて文字サイズで割る', () => {
  const box = { lines: 2, chrome: 1.375, lead: 2.625, textSize: 0.75 };
  assert.deepEqual(getNameLineWidths(11.5, box), [10, 13.5]);
  assert.deepEqual(getNameLineWidths(11.5, { ...box, indent: true }), [10, 10]);
  assert.equal(getNameLineWidths(0, box), null);
});

test('検索した植物を食草の先頭に出し、残りは元の記録順を保つ', () => {
  const plants = [...oaks, 'ナラ類', 'コナラ属'].map((name) => ({ name, label: name }));
  const order = (text, list = plants) => orderPlantsByQuery(list, parseSearchQuery(text)).map(({ label }) => label);
  const rest = (...first) => plants.map(({ name }) => name).filter((name) => !first.includes(name));
  // ぴったり一致 → 一部が一致 → 元の順
  assert.deepEqual(order('コナラ'), ['コナラ', 'コナラ属', ...rest('コナラ', 'コナラ属')]);
  assert.deepEqual(order('こなら'), order('コナラ'));
  assert.deepEqual(order('カシ'), ['カシワ', 'アラカシ', 'シラカシ', ...rest('カシワ', 'アラカシ', 'シラカシ')]);
  assert.deepEqual(order('クリ コナラ').slice(0, 3), ['コナラ', 'クリ', 'コナラ属']);
  // 昆虫名での検索や、検索していないときは並べ替えない
  assert.equal(orderPlantsByQuery(plants, null), plants);
  assert.deepEqual(order('オオミズアオ'), plants.map(({ name }) => name));
  // 英語版は和名で見つけた植物を学名で出す
  const english = [{ name: 'クヌギ', label: 'Quercus acutissima' }, { name: 'コナラ', label: 'Quercus serrata' }];
  assert.deepEqual(order('コナラ', english), ['Quercus serrata', 'Quercus acutissima']);
  assert.deepEqual(order('serrata', english), ['Quercus serrata', 'Quercus acutissima']);
  assert.deepEqual(plants.map(({ name }) => name).slice(0, oaks.length), oaks, '元の配列は変えない');
});
