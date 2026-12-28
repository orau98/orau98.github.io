import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import Papa from 'papaparse';
import { projectJournalPriorRaw, projectJournalPriorRows } from '../scripts/lib/journalSourceHistory.mjs';
import { getPlantRecordRole } from '../src/utils/flowerVisitPlants.js';
import { normalizeHostRecord } from '../src/utils/hostRecord.js';
import { buildInsectDetailNotes } from '../src/utils/insectDetailNotes.js';

const read = (table, dir = 'normalized_data') =>
  fs.readFileSync(new URL('../' + dir + '/' + table + '.csv', import.meta.url), 'utf8');
const parse = text => {
  const result = Papa.parse(text, { header: true, skipEmptyLines: true });
  assert.deepEqual(result.errors, []);
  return result.data;
};
const forSpecies = table => parse(read(table)).filter(row => row.insect_id === 'species-4389');

test('ケブカチビナミシャクの寄主8科、ビワの幼虫、成虫の訪花を区別する', () => {
  const records = forSpecies('hostplants').map(normalizeHostRecord);
  const guide = records.filter(r => r.reference === '日本産蛾類標準図鑑1 p. 310');
  assert.deepEqual(guide.map(r => r.name).sort(),
    ['キンポウゲ科', 'ヤマモモ科', 'バラ科', 'ニレ科', 'ウルシ科', 'ウコギ科', 'トベラ科', 'キク科'].sort());
  for (const row of guide) {
    assert.equal(row.lifeStage, '幼虫');
    assert.equal(getPlantRecordRole(row), 'host');
    assert.equal(row.plantPart, ''); // 原本の記述は種全体で、科別の摂食部位は不明
  }
  assert.ok(records.some(r => r.name === 'ビワ' && r.lifeStage === '幼虫' &&
    r.plantPart === '花' && getPlantRecordRole(r) === 'host'));
  assert.deepEqual(records.filter(r => getPlantRecordRole(r) === 'flower' && r.lifeStage === '成虫')
    .map(r => r.name).sort(), ['ツワブキ', 'セイタカアワダチソウ', 'ヤツデ'].sort());
  const generalNotes = forSpecies('general_notes').map(r => ({ ...r, type: r.note_type }));
  const diet = generalNotes.find(r => r.type === '生態情報' && r.page === '310' && r.content.includes('8科10種'));
  assert.match(diet.content, /広食性.*主に花や蕾/);
  assert.ok(buildInsectDetailNotes({ generalNotes }).ecologyNotes.some(r => r.content === diet.content));
});

test('公開CSVと一致し、原本照合の一部だけを変更した表は過去の監査に通らない', () => {
  for (const [table, word] of [['hostplants', 'ヤマモモ科'], ['general_notes', '8科10種']]) {
    const raw = read(table);
    assert.equal(raw, read(table, 'public'));
    const rows = parse(raw);
    const opts = { strict: true };
    const prior = projectJournalPriorRaw(raw, table, opts);
    assert.deepEqual(projectJournalPriorRows(rows, table, opts), parse(prior));
    const line = raw.split('\r\n').find(s => s.includes(',species-4389,') && s.includes(word));
    assert.ok(line);
    const changed = raw.replace(line, line.replace(word, '改変'));
    assert.throws(() => projectJournalPriorRaw(changed, table, opts));
    assert.throws(() => projectJournalPriorRows(parse(changed), table, opts));
  }
});
