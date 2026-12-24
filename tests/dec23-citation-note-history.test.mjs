import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Papa from 'papaparse';
import { notesBeforeCitation188 } from '../scripts/lib/decemberNoteHistory.mjs';
const read = path => fs.readFileSync(new URL('../'+path, import.meta.url));
const raw = read('normalized_data/general_notes.csv');
const parsed = Papa.parse(raw.toString('utf8'), { header: true, skipEmptyLines: true });
assert.deepEqual(parsed.errors, []);
const notes = new Map(parsed.data.map(row => [row.record_id,row]));
assert.equal(notes.size, parsed.data.length);
const changes=JSON.parse(read('data/source_audits/dec23-exact-citation188-2026-12-23.json')).rekeys.filter(c => c.table==='general_notes');
test('exact citation rekeys project all 22 latest notes into sealed previous source references without changing input', ()=>{
  assert.deepEqual(raw,read('public/general_notes.csv'));
  const snapshot=structuredClone(notes);
  const prior=notesBeforeCitation188(notes);
  assert.equal(prior.size,notes.size);
  assert.equal(changes.length,22);
  const ids=new Set(changes.map(c=>c.before.record_id));
  for(const {before,after} of changes) {
    assert.deepEqual(notes.get(before.record_id),after);
    assert.deepEqual(prior.get(before.record_id),before);
  }
  for(const [id,row] of notes) if(!ids.has(id)) assert.deepEqual(prior.get(id),row,id);
  assert.deepEqual(notes,snapshot);
});
test('each citation reversion, missing row and alteration to every note column fails closed',()=>{
  for(const {before,after} of changes){
    const id=before.record_id;
    const changed=new Map(notes);
    changed.set(id,before);
    assert.throws(()=>notesBeforeCitation188(changed), /Citation188 note successor mismatch/,id);
    changed.delete(id);
    assert.throws(()=>notesBeforeCitation188(changed), /Citation188 note successor mismatch/,id);
    for(const column of Object.keys(after)){
      changed.set(id,{...after,[column]:after[column]+'modified'});
      assert.throws(()=>notesBeforeCitation188(changed), /Citation188 note successor mismatch/,id+':'+column);
    }
  }
});
