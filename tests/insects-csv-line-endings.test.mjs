import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import Papa from 'papaparse';

import { readStructural7Audit, projectStructural7PriorRaw } from '../scripts/lib/structural7History.mjs';
import { normalizeCsvLineEndings } from '../src/utils/csvText.js';

const __filename = fileURLToPath(import.meta.url);
const ROOT = path.join(path.dirname(__filename), '..');
const csvPaths = ['normalized_data/insects.csv', 'public/insects.csv'];

const expectedLamiini = new Map([
  ['species-22770', 'オオスミヒゲナガカミキリ'],
  ['species-22771', 'ヨコヤマヒゲナガカミキリ'],
  ['species-22773', 'ホシベニカミキリ'],
  ['species-22774', 'エゾカミキリ'],
]);

test('insects CSV parses every mixed-source row independently', () => {
  let normalizedIds = null;
  for (const csvPath of csvPaths) {
    const raw = fs.readFileSync(path.join(ROOT, csvPath), 'utf8');
    const parsed = Papa.parse(raw, { header: true, skipEmptyLines: true });

    assert.deepEqual(parsed.errors, [], `${csvPath} should parse without joined rows`);
    const ids = parsed.data.map((row) => row.insect_id);
    assert.equal(new Set(ids).size, ids.length, `${csvPath} should keep unique insect rows`);
    // Later literature additions use numeric IDs above the original catalog.
    const catalogRows = parsed.data.filter(({ insect_id }) => {
      const number = /^species-(\d+)$/.exec(insect_id);
      return !number || Number(number[1]) <= 23159;
    });
    for (const retired of [20374, 20383, 20398, 20420, 20430]) {
      assert.ok(!ids.includes('species-' + retired));
    }
    const structural = readStructural7Audit();
    for (const {id} of structural.table.retired) assert.ok(!ids.includes(id));
    const oldParsed = Papa.parse(projectStructural7PriorRaw(raw, 'insects', {strict:true}), {header:true,skipEmptyLines:true});
    assert.deepEqual(oldParsed.errors, []);
    const catalogPrior = oldParsed.data.filter(({ insect_id }) => {
      const number = /^species-(\d+)$/.exec(insect_id);
      return !number || Number(number[1]) <= 23159;
    });
    assert.equal(catalogPrior.length, 9935, `${csvPath} exact predecessor should retain each original row`);
    assert.ok(['species-SC240','species-SC290','species-21798','species-22679'].every(id=>!ids.includes(id)));
    assert.equal(catalogRows.length, 9935 - structural.table.retired.length - 4, `${csvPath} should retain every original non-retired row`);
    assert.equal(
      catalogRows.filter((row) => row.family === 'Cerambycidae').length,
      1164,
      `${csvPath} should retain every canonical Cerambycidae row`,
    );
    if (normalizedIds === null) normalizedIds = ids;
    else assert.deepEqual(ids, normalizedIds, `${csvPath} should match normalized_data IDs`);
    assert.equal(
      catalogRows.filter((row) => row.subfamily === 'Scolytinae').length,
      320,
      `${csvPath} should retain all non-retired Scolytinae catalog rows`,
    );

    const byId = new Map(parsed.data.map((row) => [row.insect_id, row]));
    for (const [insectId, japaneseName] of expectedLamiini) {
      assert.equal(byId.get(insectId)?.japanese_name, japaneseName, `${csvPath}: ${insectId}`);
      assert.equal(byId.get(insectId)?.__parsed_extra, undefined, `${csvPath}: ${insectId} should not absorb adjacent rows`);
    }
    assert.equal(byId.has('species-22707'), false);
    assert.equal(byId.get('species-22706')?.japanese_name, 'イツホシシロカミキリ');
    assert.match(byId.get('species-22706')?.synonyms || '', /Olenecamptus bilobus nipponensis Dillon & Dillon, 1948/);
    assert.equal(byId.has('species-22772'), false, `${csvPath}: old-combination duplicate should be merged`);
    assert.equal(byId.has('species-21184'), false, `${csvPath}: P. tokyoensis should be merged`);
    assert.match(byId.get('species-21182')?.synonyms || '', /Periphyllus tokyoensis Sorin, 1990/);
    assert.equal(
      byId.get('species-22771')?.synonyms.includes('Monochamus yokoyamai Gressitt, 1937'),
      true,
      `${csvPath}: merged old combination should remain searchable as a synonym`,
    );
  }
});

test('CSV line-ending normalizer prevents Papa Parse row joining', () => {
  const mixed = 'id,name\r\n1,alpha\n2,beta\r\n';
  const parsed = Papa.parse(normalizeCsvLineEndings(mixed), { header: true, skipEmptyLines: true });

  assert.deepEqual(parsed.errors, []);
  assert.deepEqual(parsed.data, [
    { id: '1', name: 'alpha' },
    { id: '2', name: 'beta' },
  ]);
});
