import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {applySugiNoteSuccessor,projectSugi,notesBeforeSugi} from '../scripts/lib/sugi1987.mjs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const raw=read('../data/source_audits/sugi3-original-2026-12-23.json'),f=JSON.parse(raw);
const notes=toObjects(parseCsv(read('../normalized_data/general_notes.csv'))).map(({__recordIndex,...r})=>r);
test('three later original-image ecology successors preserve historical ledgers and exact other fields',()=>{
 assert.equal(createHash('sha256').update(raw).digest('hex'),'e5a0b08809d74d76cdcbb9a6ec578c9d364ef2a82303ff4b69981deaddc39921');
 assert.equal(read('../normalized_data/general_notes.csv'),read('../public/general_notes.csv'));
 assert.deepEqual(f.map(c=>c.id),['note-sugi1987-p180-01','note-sugi1987-p194-03','note-sugi1987-p236-03']);
 const latest=projectSugi().notes;
 for(const c of f){
  assert.deepEqual({...c.before,content:c.after.content},c.after,c.id);
  assert.deepEqual(notes.find(r=>r.record_id===c.id),c.after);
  assert.deepEqual(applySugiNoteSuccessor(c.before),c.after);
  assert.deepEqual(latest.get(c.id),c.after);
  assert.throws(()=>applySugiNoteSuccessor(c.after));
  for(const [field,value] of Object.entries(c.after)){
   const altered=new Map(latest);altered.set(c.id,{...c.after,[field]:value+'__tampered__'});assert.throws(()=>notesBeforeSugi(altered));
  }
  const reversion=new Map(latest);reversion.set(c.id,c.before);assert.throws(()=>notesBeforeSugi(reversion));
 }
});
