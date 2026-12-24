import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { splitYListAliases } from '../src/utils/ylistAliases.js';

test('YList retains comma and semicolon citations but separates actual aliases', () => {
  const first = 'ヤギヤナギ (Makino in J. J. B. 7(7): (270), 1931)';
  const second = 'セイヨウヤマネコヤナギ (Kimura in J. J. B. 52: 94, 1977).';
  const third = 'ヒロハヤマハハコ (Kitamura 1937; 244)';
  assert.deepEqual(splitYListAliases(first + ', ' + second), [first, second]);
  assert.deepEqual(splitYListAliases(third + '、エゾカワラハハコ'), [third, 'エゾカワラハハコ']);
  assert.deepEqual(splitYListAliases('甲（A，B）、乙; 丙，丁； 戊 '), ['甲（A，B）', '乙', '丙', '丁', '戊']);
  assert.deepEqual(splitYListAliases(null), []);
});

test('YList leaves nomenclatural qualifiers with their alias and tolerates unmatched brackets', () => {
  const name = 'リュウキュウアワブキ (Nemoto, Fl. Jap. Suppl.: 458, 1936), sub nom. M. lutchuensis Koidz.';
  assert.deepEqual(splitYListAliases(name), [name]);
  assert.deepEqual(splitYListAliases('ヒロハコケモモ ((Kitagawa 1979)，オオバコケモモ'), [
    'ヒロハコケモモ ((Kitagawa 1979)', 'オオバコケモモ',
  ]);
});

test('committed YList has complete names and no standalone year or citation fragments', () => {
  const data = JSON.parse(readFileSync(new URL('../normalized_data/ylist-lite.json', import.meta.url)));
  const names = Object.values(data.plants).flatMap((plant) => plant.aliases || []);
  const fragment = /^(?:\d{4}[)）]\.?|(?:sub nom\.|pro syn\.|sp\. nov\.|non |Fl\. Jap\.))/u;
  assert.deepEqual([...names, ...Object.keys(data.aliasToCanonical)].filter((name) => fragment.test(name)), []);
  const alias = 'ヤギヤナギ (Makino in J. J. B. 7(7): (270), 1931)';
  assert.ok(data.plants.バッコヤナギ.aliases.includes(alias));
  assert.equal(data.aliasToCanonical[alias], 'バッコヤナギ');
  assert.equal(data.aliasToCanonical['シナサルナシ (Makino in J. J. B. 7(7): (270), 1931)'], 'オニマタタビ');
});
