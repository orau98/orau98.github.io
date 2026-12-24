import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {projectCMethodScope21PriorCsv} from './helpers/c-methodscope21-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z);
import {cBoundary16Fixture as f,projectCBoundary16PriorCsv,projectCBoundary16PriorMap} from './helpers/c-boundary16-successor.mjs';
test('Sixteen historical geographic boundary claims correctly limited to original publication time, without changing host or other note records',()=>{const raw=read('normalized_data/general_notes.csv');assert.equal(raw,read('public/general_notes.csv'));const prior=rows(projectCBoundary16PriorCsv(raw)),live=rows(projectCMethodScope21PriorCsv(raw)),exp=new Map(f.changes.map(z=>[z.id,z.after]));assert.equal(exp.size,16);assert.equal(f.retained.length,0);assert.equal(f.changes.filter(z=>z.before.page!==z.after.page).length,9);assert.equal(live.length,9426);assert.deepEqual(live,prior.map(z=>exp.get(z.record_id)||z));assert.deepEqual(projectCBoundary16PriorMap(new Map(rows(raw).map(z=>[z.record_id,z]))),new Map(prior.map(z=>[z.record_id,z])));for(const z of f.changes){assert.throws(()=>projectCBoundary16PriorCsv(raw.replace(z.afterRaw,z.beforeRaw)));assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.before.page!==z.after.page?['content','page']:['content']);}});

import {projectInsectNotes} from '../src/utils/insectNoteRevisions.js';
test('Five exact existing display projections retain historic input and new source qualifiers without resurrecting duplicate onset text',()=>{
 const old=JSON.parse(read('normalized_data/general_note_display_revisions.json'));
 const revised=JSON.parse(read('normalized_data/c_boundary16_display_successors.json'));
 const expected=['note-tamamushi-10014-ecology-c1d241a57725','note-tamamushi-10015-ecology-51ce38adff3e','note-tamamushi-10050-ecology-1bedec49ca41','note-tamamushi-10052-ecology-a55be7db4113','note-tamamushi-10132-ecology-181513dbc146'];
 assert.deepEqual(Object.keys(revised).sort(),expected.sort());
 const fields=['insect_id','note_type','content','reference','page','year'];const row=(record_id,values)=>({record_id,...Object.fromEntries(fields.map((k,i)=>[k,values[i]]))});
 for(const id of expected){
  const change=f.changes.find(z=>z.id===id),historic=old[id],successor=revised[id];
  assert.deepEqual(row(id,historic[0]),change.before);assert.deepEqual(row(id,successor[0]),change.after);
  const histOut=historic[1].map(([rid,...v])=>row(rid,v)),newOut=successor[1].map(([rid,...v])=>row(rid,v));
  assert.deepEqual(projectInsectNotes([change.before]),histOut);assert.deepEqual(projectInsectNotes([change.after]),newOut);
  assert.equal(newOut.length,1);assert.match(newOut[0].content,/同図鑑刊行時点/);assert.equal(newOut[0].page,change.after.page);assert.equal(newOut[0].year,histOut[0].year);
  for(const key of Object.keys(change.after)){const tamper={...change.after,[key]:change.after[key]+'-tamper'};assert.deepEqual(projectInsectNotes([tamper]),[tamper]);}
 }
});
