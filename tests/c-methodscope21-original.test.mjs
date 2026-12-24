import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {projectCSourceScope24PriorCsv} from './helpers/c-sourcescope24-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z);
import {cMethodScope21Fixture as f,projectCMethodScope21PriorCsv,projectCMethodScope21PriorMap} from './helpers/c-methodscope21-successor.mjs';
test('Twenty-one exact source-method and ecology scope clarifications, without changing host or other note records',()=>{const raw=read('normalized_data/general_notes.csv');assert.equal(raw,read('public/general_notes.csv'));const prior=rows(projectCMethodScope21PriorCsv(raw)),live=rows(projectCSourceScope24PriorCsv(raw)),exp=new Map(f.changes.map(z=>[z.id,z.after]));assert.equal(exp.size,21);assert.equal(f.retained.length,0);assert.equal(f.changes.filter(z=>z.before.page!==z.after.page).length,3);assert.equal(live.length,9426);assert.deepEqual(live,prior.map(z=>exp.get(z.record_id)||z));assert.deepEqual(projectCMethodScope21PriorMap(new Map(rows(raw).map(z=>[z.record_id,z]))),new Map(prior.map(z=>[z.record_id,z])));for(const z of f.changes){assert.throws(()=>projectCMethodScope21PriorCsv(raw.replace(z.afterRaw,z.beforeRaw)));assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.before.page!==z.after.page?['content','page']:['content']);}});
import {projectInsectNotes} from '../src/utils/insectNoteRevisions.js';
test('Exact method successor preserves the historical seasonal display projection and adds the printed page',()=>{
 const id='note-tamamushi-10020-ecology-0512bc7e1900',old=JSON.parse(read('normalized_data/general_note_display_revisions.json'))[id],next=JSON.parse(read('normalized_data/c_methodscope21_display_successors.json'));
 assert.deepEqual(Object.keys(next),[id]);const change=f.changes.find(z=>z.id===id),fields=['insect_id','note_type','content','reference','page','year'],row=(record_id,values)=>({record_id,...Object.fromEntries(fields.map((k,i)=>[k,values[i]]))});
 assert.deepEqual(row(id,old[0]),change.before);assert.deepEqual(row(id,next[id][0]),change.after);
 const histOut=old[1].map(([rid,...v])=>row(rid,v)),newOut=next[id][1].map(([rid,...v])=>row(rid,v));
 assert.deepEqual(projectInsectNotes([change.before]),histOut);assert.deepEqual(projectInsectNotes([change.after]),newOut);
 assert.equal(newOut.length,1);assert.equal(newOut[0].note_type,'出現時期');assert.equal(newOut[0].page,'117');assert.equal(newOut[0].record_id,id);
 for(const key of Object.keys(change.after)){const tamper={...change.after,[key]:change.after[key]+'-tamper'};assert.deepEqual(projectInsectNotes([tamper]),[tamper]);}
});
