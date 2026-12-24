import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import Papa from 'papaparse';
import { verifyWinterNoteRows, winterNoteRecheck } from '../scripts/lib/winterNoteRecheck.mjs';

const root = path.resolve(import.meta.dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const parse = (text) => Papa.parse(text, { header: true, skipEmptyLines: true }).data;
const canonical = read('normalized_data/general_notes.csv');
const notes = parse(canonical);
const file = 'data/source_audits/winter-note-recheck-2026-12-15.json';
const edits = JSON.parse(read(file));

test('winter recheck keeps explicit geographic and rearing limitations with exact evidence pages', () => {
  assert.deepEqual([edits.ecology.length, edits.emergence.length, edits.geometrid.length], [14, 14, 18]);
  for (const rows of [notes, parse(read('public/general_notes.csv'))]) {
    verifyWinterNoteRows(root, rows);
    const find = (id) => rows.find((row) => row.record_id === id);
    const timing = (n) => find('note-KIRIGA-EMERGENCE-' + n);
    assert.match(timing('012').content, /徳之島/);
    assert.equal(timing('012').page, '59');
    assert.match(timing('091').content, /暖地の平地.*信州/);
    assert.equal(timing('091').page, '99');
    assert.match(find('note-1004915').content, /都市近郊/);
    assert.match(find('note-1004716').content, /飼育下/);
  }
});

test('versioned evidence rejects altered approval, identity drift, missing IDs and a stale page', (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'winter-ledger-'));
  t.after(() => fs.rmSync(dir, { force: true, recursive: true }));
  fs.mkdirSync(path.join(dir, 'data/source_audits'), { recursive: true });
  fs.writeFileSync(path.join(dir, file), read(file).replace('信州', '本州'));
  assert.throws(() => verifyWinterNoteRows(dir, notes), /SHA-256 mismatch/);
  const july = parse(read('data/source_audits/japan-winter-noctuid-ecology.csv'));
  const entry = july.find((row) => row.record_id === 'note-1004915');
  entry.approved_content += '。';
  assert.throws(() => winterNoteRecheck(root, 'ecology', july), /Wrong prior/);
  for (const [key, value] of [['insect_id', 'species-9999'], ['year', '2000'], ['page', '98']]) {
    const altered = notes.map((row) => row.record_id === 'note-KIRIGA-EMERGENCE-091'
      ? { ...row, [key]: value } : row);
    assert.throws(() => verifyWinterNoteRows(root, altered), /drift/);
  }
  assert.throws(() => verifyWinterNoteRows(root, notes.filter((row) => row.record_id !== 'note-1004915')), /Missing/);
});

for (const [scope, script, envKey] of [
  ['ecology', 'apply-kiriga-ecology-audit', 'KIRIGA_ECOLOGY_NOTES_PATH'],
  ['emergence', 'apply-kiriga-emergence-audit', 'KIRIGA_EMERGENCE_NOTES_PATH'],
  ['geometrid', 'apply-japanese-winter-geometrid-note-audit', 'WINTER_GEOMETRID_NOTE_AUDIT_NOTES_PATH'],
]) {
  test('winter ' + scope + ' preserves reviewed bytes and rejects mixed snapshots before writing', (t) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'winter-rec-'));
    t.after(() => fs.rmSync(dir, { force: true, recursive: true }));
    const target = path.join(dir, 'notes.csv');
    const run = () => spawnSync(process.execPath, [path.join(root, 'scripts', script + '.mjs')], {
      cwd: root, encoding: 'utf8', env: { ...process.env, [envKey]: target },
    });
    fs.writeFileSync(target, canonical);
    const result = run();
    assert.equal(result.status, 0, result.stderr);
    assert.equal(fs.readFileSync(target, 'utf8'), canonical);
    const changed = edits[scope][0];
    const mixed = Papa.unparse(notes.map((row) => row.record_id === changed.record_id
      ? { ...row, page: '999' } : row));
    fs.writeFileSync(target, mixed);
    const rejected = run();
    assert.notEqual(rejected.status, 0);
    assert.match(rejected.stderr, /Incomplete winter-note recheck/);
    assert.equal(fs.readFileSync(target, 'utf8'), mixed);
  });
}

test('Both authenticated method-scope successors retain the complete winter-note identities',()=>{
 const f=JSON.parse(read('data/source_audits/c-methodscope21-original-2026-12-25.json'));
 for(const id of ['note-1004717','note-1004726']){
  const c=f.changes.find(x=>x.id===id),row=notes.find(x=>x.record_id===id);
  assert.deepEqual(row,c.after);
  for(const key of Object.keys(row)){
   assert.throws(()=>verifyWinterNoteRows(root,notes.map(x=>x===row?{...x,[key]:x[key]+'-tamper'}:x)),/drift|Missing/);
  }
  assert.throws(()=>verifyWinterNoteRows(root,notes.map(x=>x===row?c.before:x)),/drift/);
  assert.throws(()=>verifyWinterNoteRows(root,[...notes,row]),/drift/);
 }
});
