import {projectCScope32PriorCsv} from './helpers/c-scope32-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {cSourceScope2Fixture as f,projectCSourceScope2PriorCsv,projectCSourceScope2PriorMap} from './helpers/c-sourcescope2-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z);
test('Two exact source-scope ecology clarifications with original printed page and H027 protected hold; no other note changes',()=>{
 const raw=read('normalized_data/general_notes.csv');assert.equal(raw,read('public/general_notes.csv'));
 const prior=rows(projectCSourceScope2PriorCsv(raw)),live=rows(projectCScope32PriorCsv(raw)),exp=new Map(f.changes.map(z=>[z.id,z.after]));
 assert.equal(live.length,9426);assert.equal(exp.size,2);assert.equal(f.retained.length,1);assert.deepEqual(live,prior.map(z=>exp.get(z.record_id)||z));
 assert.deepEqual(projectCSourceScope2PriorMap(new Map(rows(raw).map(z=>[z.record_id,z]))),new Map(prior.map(z=>[z.record_id,z])));
 assert.equal(f.retained[0].record_id,'note-hamushi6-audit-20260712-0041');assert.match(f.retained[0].content,/路傍/);
 for(const z of f.changes){assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.id==='note-000006'?['content','page']:['content']);assert.throws(()=>projectCSourceScope2PriorCsv(raw.replace(z.afterRaw,z.beforeRaw)));const parsed=parseCsv(raw),r=toObjects(parsed).find(x=>x.record_id===z.id);for(const [k,v] of Object.entries(z.after))assert.throws(()=>projectCSourceScope2PriorCsv(applyEdits(raw,parsed.records,[{recordIndex:r.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));}
});
import {assertSource6NotePopulation,kanagawaNoteHistory} from '../scripts/lib/decemberNoteHistory.mjs';
test('H072 exact original uncertainty authenticates later stage without permitting rollback of the December Source6 population',()=>{
 const live=rows(read('normalized_data/general_notes.csv')),c=f.changes.find(z=>z.id==='note-20260508-hostecology-024');
 const source=arr=>arr.filter(r=>r.reference.split(/\s*;\s*/u).includes('日本産ハムシ科生態覚書 (6)'));
 assert.equal(source(live).length,198);assert.doesNotThrow(()=>assertSource6NotePopulation(source(live)));
 const stage=kanagawaNoteHistory(live);assert.deepEqual(stage.approved.get(c.id),c.after);
 assert.throws(()=>assertSource6NotePopulation(source(live).map(r=>r.record_id===c.id?c.before:r)),/Source6 notes drifted/);
 for(const k of Object.keys(c.after)){
  const drift=live.map(r=>r.record_id===c.id?{...r,[k]:r[k]+'-tamper'}:r);
  assert.throws(()=>assertSource6NotePopulation(source(drift)));
  assert.throws(()=>kanagawaNoteHistory(drift));
 }
});
