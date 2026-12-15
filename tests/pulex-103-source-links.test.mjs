import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import { getBibliographyEntry } from '../src/utils/bibliography.js';
import { getSourceLink } from '../src/utils/sourceLinks.js';

const rows = (name) => {
  const file = new URL('../normalized_data/' + name + '.csv', import.meta.url);
  const parsed = Papa.parse(fs.readFileSync(file, 'utf8'), { header: true, skipEmptyLines: true });
  assert.deepEqual(parsed.errors, []);
  return new Map(parsed.data.map(r => [r.record_id, r]));
};

test('Pulex 103: the Nycteola note resolves to Matsui & Oka, not to an unrelated pyraloid paper', () => {
  const nycteola = rows('general_notes').get('note-literature-20261201-064');
  assert.equal(nycteola.insect_id, 'species-4943');
  assert.equal(nycteola.reference, 'matsui-oka-2024-nycteola');
  const item = getBibliographyEntry(nycteola.reference);
  assert.equal(item.journal, 'Pulex');
  assert.equal(item.volume, '103');
  assert.equal(item.year, '2024');
  assert.deepEqual(item.authors, ['松井悠樹', '岡太陽']);
  assert.equal(item.title, 'マエシロモンキノカワガをウバメガシから採集');
  assert.equal(getBibliographyEntry(item.title), item);
  assert.equal(nycteola.page, item.pages);
  assert.ok(getSourceLink(nycteola.reference).endsWith('Pulex_No103.pdf#page=51'));
});
