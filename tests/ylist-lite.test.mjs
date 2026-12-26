import test from 'node:test';
import assert from 'node:assert/strict';

import { augmentYListLiteWithScientificAliases, buildYListLite } from '../scripts/lib/ylistLite.mjs';

const row = (name, aliases, scientificName, family = 'ブナ科') => ({
  和名: name, 別名: aliases, 学名: scientificName, 'LAPG 科名': family, 'LAPGII::LAPG 目': 'ブナ目',
});

// YList の CSV はリポジトリに無く、ふだんのビルドでは通らない処理なので、ここで確かめる。
test('YList の行から、食草に出てくる植物だけの索引を作る', () => {
  const rows = [
    row('コナラ', '', 'Quercus serrata Murray'),
    row('ミズナラ', 'オオナラ', 'Quercus crispula Blume'),
    row('アカガシ', '', 'Quercus acuta Thunb.'),
  ];
  const lite = buildYListLite(rows, new Set(['コナラ', 'オオナラ']));
  assert.deepEqual(Object.keys(lite.plants), ['コナラ', 'ミズナラ']);
  assert.deepEqual(lite.familiesMap, { ブナ科: ['コナラ', 'ミズナラ'] });
  assert.deepEqual(lite.ordersMap, { ブナ目: ['コナラ', 'ミズナラ'] });
  assert.deepEqual(lite.aliasToCanonical, { オオナラ: 'ミズナラ' });
  assert.equal(Object.keys(buildYListLite(rows, new Set()).plants).length, 3, '食草の指定が無ければ全件を載せる');
});

test('学名は、1つの植物だけを指すときに限り別名の索引へ加える', () => {
  const plants = {
    コナラ: { scientificName: 'Quercus serrata Murray', aliases: [] },
    テリハコナラ: { scientificName: 'Quercus serrata Murray', aliases: [] },
    ミズナラ: { scientificName: 'Quercus crispula Blume var. crispula', aliases: [] },
  };
  const { aliasToCanonical } = augmentYListLiteWithScientificAliases({ plants, aliasToCanonical: { オオナラ: 'ミズナラ' } });
  assert.deepEqual(aliasToCanonical, {
    オオナラ: 'ミズナラ',
    'Quercus crispula Blume var. crispula': 'ミズナラ',
    'Quercus crispula Blume': 'ミズナラ',
  });
});
