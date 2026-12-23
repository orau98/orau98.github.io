import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { parseCsv, toObjects } from '../scripts/lib/csvQuality.mjs';

const fixtureRaw = fs.readFileSync('data/source_audits/insect-simple-nomenclature-seven-2026-12-23.json');
const sealed = 'a2556d11e04fc37052f7c76faad15c4200c877187b0d5dd504a524861a13f93a';
const fixture = JSON.parse(fixtureRaw);
const paths = ['normalized_data/insects.csv', 'public/insects.csv'];
const rows = toObjects(parseCsv(fs.readFileSync(paths[0], 'utf8')));
function validate(data) {
  const index = new Map(data.map(row => [row.insect_id, row]));
  assert.equal(index.size, data.length);
  for (const item of fixture) {
    const row = index.get(item.id);
    assert.ok(row, item.id);
    const actual = Object.fromEntries(Object.entries(row).filter(([key]) => key !== '__recordIndex'));
    assert.deepEqual(actual, item.after, item.id);
    const keys = Object.keys(item.before).filter(key => item.before[key] !== item.after[key]);
    assert.deepEqual(keys.sort(), Object.keys(item.delta).sort(), item.id);
    assert.ok(keys.every(key => ['year', 'species', 'scientific_name'].includes(key)));
    assert.equal(item.before.insect_id, item.after.insect_id);
  }
}
test('sealed seven original nomenclature and formatting corrections preserve unrelated fields and CSV mirrors', () => {
  assert.equal(crypto.createHash('sha256').update(fixtureRaw).digest('hex'), sealed);
  assert.equal(fixture.length, 7);
  assert.equal(new Set(fixture.map(x => x.id)).size, 7);
  validate(rows);
  assert.deepEqual(fs.readFileSync(paths[0]), fs.readFileSync(paths[1]));
});
test('each of seven exact corrections rejects old-row reinjection', () => {
  for (const item of fixture) {
    assert.throws(() => validate(rows.map(row => row.insect_id === item.id ? item.before : row)), { name: 'AssertionError' });
  }
});

import { buildInsectPath, findInsectByRouteName } from '../src/utils/insectSlug.js';
import { getPreviousInsectMetaSlug, getPreviousInsectRouteNames } from '../src/utils/insectScientificName.js';
import { resolveInsectDetail } from '../src/utils/insectDetailRoute.js';
import { slugifyScientificLabel } from '../src/utils/englishNaming.js';
test('former URL labels remain technical only, while new JA and EN routes resolve same stable ID', () => {
  const profile = row => ({ id: row.insect_id, name: row.japanese_name || row.scientific_name,
    routeName: row.japanese_name || row.scientific_name, scientificName: row.scientific_name, type: 'leafbeetle' });
  const profiles=rows.filter(row => row.insect_id.startsWith('species-H')).map(profile);
  for(const item of fixture) {
    const current = profiles.find(row=>row.id===item.id);
    assert.equal(getPreviousInsectMetaSlug(item.id), item.technical_route.oldSlug);
    assert.equal(slugifyScientificLabel(item.after.scientific_name), item.technical_route.newSlug);
    assert.deepEqual(getPreviousInsectRouteNames(item.id), item.technical_route.names);
    for(const n of item.technical_route.names) assert.equal(findInsectByRouteName(profiles,n,'leafbeetle')?.id,item.id);
    for(const locale of ['ja','en']) {
      for(const p of [profile(item.before),current]) {
        const param=buildInsectPath(p,locale).split('/').filter(Boolean).at(-1);
        assert.equal(resolveInsectDetail(profiles,param,'leafbeetle').insect?.id,item.id);
      }
    }
    assert.equal(item.after.synonyms,item.before.synonyms);
  }
});
