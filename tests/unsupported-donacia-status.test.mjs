import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import { projectInsectNotes } from '../src/utils/insectNoteRevisions.js';
import { convertNormalizedDataToStandardFormat } from '../src/utils/normalizedDataParser.js';

const read = name => {
  const path = new URL('../normalized_data/' + name + '.csv', import.meta.url);
  const parsed = Papa.parse(fs.readFileSync(path, 'utf8'), { header: true, skipEmptyLines: true });
  assert.deepEqual(parsed.errors, []);
  return parsed.data;
};
const notes = read('general_notes');
const insects = read('insects');

// 700dc270f6のhamushi_integrated_masterでは旧名の命名年と同じ年、出典は空欄。
// 環境省RL2020昆虫類に該当名なし。東京2020 p.128・神奈川2026 p.9の地域指定も転記しない。
for (const [id, species, content, year] of [
  ['note-000393', 'species-H395', 'NT', '1929'],
  ['note-000394', 'species-H396', 'DD', '1963'],
]) {
  test(id + '：典拠不明の保全区分は正本に残し、出典一覧と詳細データには配信しない', () => {
    const matches = notes.filter(row => row.record_id === id);
    const expected = {
      record_id: id, insect_id: species, note_type: '保全状況',
      content, reference: 'ハムシハンドブック', page: '', year,
    };
    assert.deepEqual(matches, [expected]);
    const input = Object.freeze({ ...expected });
    assert.deepEqual(projectInsectNotes([input]), []);
    assert.ok(!projectInsectNotes(notes).some(row => row.record_id === id));
    const build = rows => Object.values(convertNormalizedDataToStandardFormat(
      insects.filter(row => row.insect_id === species), [], rows,
    )).flat();
    const result = build([input]);
    assert.equal(result.length, 1);
    assert.equal(result[0].id, species);
    assert.deepEqual(result[0].generalNotes, []);
    assert.deepEqual(result, build([]));
    assert.deepEqual(matches, [expected]);

    for (const key of Object.keys(expected)) {
      const changed = { ...expected, [key]: expected[key] + '1' };
      assert.deepEqual(projectInsectNotes([changed]), [changed], key);
    }
    const scoped = { ...input, content: '地域指定', reference: '当該地域の資料', page: '1', year: '2026' };
    const independent = { ...input, record_id: 'note-other-' + id };
    assert.deepEqual(projectInsectNotes([independent, input]), [independent]);
    assert.deepEqual(projectInsectNotes([input, independent]), [independent]);
    assert.deepEqual(projectInsectNotes([scoped]), [scoped]);
    assert.equal(build([scoped])[0].generalNotes[0].content, scoped.content);
  });
}
