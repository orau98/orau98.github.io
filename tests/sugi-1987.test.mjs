import test from 'node:test';
import assert from 'node:assert/strict';
import { checkSugi, projectSugi, notesBeforeSugi } from '../scripts/lib/sugi1987.mjs';
import { getCompactReferenceMeta } from '../src/utils/sourceLinks.js';
import { buildInsectDetailNotes } from '../src/utils/insectDetailNotes.js';
import { getDetailHostNames } from '../src/utils/relatedInsects.js';
import { convertNormalizedDataToStandardFormat } from '../src/utils/normalizedDataParser.js';
import fs from 'node:fs';
import Papa from 'papaparse';

test('杉編（1987）の承認記録だけを正本の学名・和名・植物科・冊子頁に照合する', () => {
  assert.deepEqual(checkSugi(), { notes: 928, hosts: 177 });
  const { notes, hosts } = projectSugi();
  const plum = [...notes.values()].find(row => row.insect_id === 'species-1553');
  assert.ok(plum && !plum.content.includes('9月'));
  const cite = getCompactReferenceMeta(plum.reference);
  assert.equal(cite.location, 'p. 13');
  assert.equal(cite.publication, '日本産蛾類生態図鑑');
  assert.equal(cite.link, 'https://ndlsearch.ndl.go.jp/books/R100000002-I000002033399');
  const plants = [...hosts.values()];
  assert.ok(plants.some(r => r.insect_id === 'species-4465' && r.plant_name === 'トベラ'));
  assert.ok(!plants.some(r => r.insect_id === 'species-1573' && ['クワ', 'アザミ'].includes(r.plant_name)));
  assert.equal(notesBeforeSugi(notes).size, 0);
  const altered = new Map(notes);
  altered.set(plum.record_id, { ...plum, page: '14' });
  assert.throws(() => notesBeforeSugi(altered));
  altered.delete(plum.record_id);
  assert.throws(() => notesBeforeSugi(altered));
  assert.throws(() => notesBeforeSugi(new Map([...notes, ['extra', { ...plum, record_id: 'extra' }]])));
});

test('追加した幼虫食草は種ページに表示され、幼虫の観察月は成虫の出現期に入らない', () => {
  const { notes, hosts } = projectSugi();
  const ids = new Set([...notes.values(), ...hosts.values()].map(r => r.insect_id));
  const insects = Papa.parse(fs.readFileSync(new URL('../normalized_data/insects.csv', import.meta.url), 'utf8'),
    { header: true, skipEmptyLines: true }).data.filter(r => ids.has(r.insect_id));
  const projected = convertNormalizedDataToStandardFormat(insects, [...hosts.values()], [...notes.values()]);
  const byId = new Map(projected.moths.map(r => [r.id, r]));
  assert.equal(byId.size, ids.size);
  for (const host of hosts.values()) {
    assert.ok(getDetailHostNames(byId.get(host.insect_id)).includes(host.plant_name), host.record_id);
  }
  for (const insect of byId.values()) {
    for (const record of buildInsectDetailNotes(insect).seasonRecords) {
      assert.match(record.content, /成虫/, insect.id + ' ' + record.content);
    }
  }
});
