import {projectCSourceScope2PriorCsv} from './helpers/c-sourcescope2-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z);
import {cSourceScope24Fixture as f,projectCSourceScope24PriorCsv,projectCSourceScope24PriorMap} from './helpers/c-sourcescope24-successor.mjs';
test('Twenty-four exact source scope and page clarifications, without changing host or other note records',()=>{const raw=read('normalized_data/general_notes.csv');assert.equal(raw,read('public/general_notes.csv'));const prior=rows(projectCSourceScope24PriorCsv(raw)),live=rows(projectCSourceScope2PriorCsv(raw)),exp=new Map(f.changes.map(z=>[z.id,z.after]));assert.equal(exp.size,24);assert.equal(f.retained.length,0);assert.equal(f.changes.filter(z=>z.before.page!==z.after.page).length,8);assert.equal(live.length,9426);assert.deepEqual(live,prior.map(z=>exp.get(z.record_id)||z));assert.deepEqual(projectCSourceScope24PriorMap(new Map(rows(raw).map(z=>[z.record_id,z]))),new Map(prior.map(z=>[z.record_id,z])));for(const z of f.changes){assert.throws(()=>projectCSourceScope24PriorCsv(raw.replace(z.afterRaw,z.beforeRaw)));assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.before.page!==z.after.page?['page']:['content']);}});
import {kamikiriNoteHistory,kabeNoteHistory,kanagawaNoteHistory} from '../scripts/lib/decemberNoteHistory.mjs';
test('Thirteen exact scoped successors preserve three historical replay cohorts and reject partial restoration or any field drift',()=>{
 const active=rows(read('normalized_data/general_notes.csv'));const prior=rows(projectCSourceScope24PriorCsv(read('normalized_data/general_notes.csv')));
 const groups=[
  ['Kamikiri',f.changes.filter(c=>c.after.reference==='日本産カミキリムシ'),kamikiriNoteHistory,list=>list],
  ['Kabe',f.changes.filter(c=>c.id.startsWith('note-SCOLYT-KABE-1959-')),kabeNoteHistory,list=>list.filter(r=>r.record_id.startsWith('note-SCOLYT-KABE-1959-'))],
  ['Kanagawa',f.changes.filter(c=>c.id==='note-20260508-hostecology-092'),kanagawaNoteHistory,list=>list],
 ];
 assert.deepEqual(groups.map(([,p])=>p.length),[9,3,1]);
 for(const [label,pairs,history,scope] of groups){
  const final=history(scope(active)),old=history(scope(prior));
  for(const c of pairs){
   assert.deepEqual(final.approved.get(c.id),c.after,label);assert.deepEqual(old.approved.get(c.id),c.before,label);
   for(const key of Object.keys(c.after)){
    const drift=active.map(r=>r.record_id===c.id?{...r,[key]:r[key]+'-tamper'}:r);
    assert.throws(()=>history(scope(drift)),undefined,label+' '+c.id+' '+key);
   }
   if(pairs.length>1)assert.throws(()=>history(scope(active.map(r=>r.record_id===c.id?c.before:r))),undefined,label+' partial rollback');
  }
 }
});
