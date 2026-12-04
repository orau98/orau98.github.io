import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import Papa from 'papaparse';

function readRecords(file) {
  const raw = fs.readFileSync(new URL(`../normalized_data/${file}.csv`, import.meta.url), 'utf8');
  return Papa.parse(raw, { header: true, skipEmptyLines: true }).data;
}

const hosts = readRecords('hostplants');
const notes = readRecords('general_notes');

test('a refusal or a pupation substrate does not become a feeding record', () => {
  const winterHosts = hosts.filter(row => row.insect_id === 'species-3746' && row.reference === '日本の冬尺蛾');
  for (const plant of ['オナラ', 'コナラ', 'ヤマハンノキ']) {
    assert.ok(!winterHosts.some(row => row.plant_name === plant), plant);
  }
  const note = notes.find(row => row.record_id === 'note-1004718');
  assert.match(note.content, /コナラには食いつかなかった/);

  const orekuNote = notes.find(row => row.record_id === 'note-jhj139-216-oreku');
  assert.equal(orekuNote.insect_id, 'species-4928');
  assert.match(orekuNote.content, /コゴメヤナギ.+営繭/);
  assert.ok(!hosts.some(row => row.insect_id === orekuNote.insect_id &&
    row.plant_name === 'コゴメヤナギ' && /西尾|139号/.test(row.reference)));
});

test('the moth guide retains the recorded host, with potential hosts only in the note', () => {
  const fromGuide = hosts.filter(row => row.insect_id === 'species-3663' && row.reference === '日本産蛾類標準図鑑1');
  assert.deepEqual(fromGuide.map(row => row.plant_name), ['アカマツ']);
  assert.match(fromGuide[0].notes, /可能性/);
  assert.equal(fromGuide[0].plant_part, '');
});

test('season and ecology text retain the geographical or biological qualifier', () => {
  const byId = new Map(notes.map(row => [row.record_id, row]));
  assert.match(byId.get('note-999076').content, /石垣島.*3月/);
  assert.match(byId.get('note-1001580').content, /蛹で越冬/);
  assert.ok(!byId.has('note-1002770'));
  assert.match(byId.get('note-1002770-adult-season').content, /4～9月/);
});
