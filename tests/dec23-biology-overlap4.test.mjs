import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {projectExactBiologyPredecessor as project,biology4} from '../scripts/lib/citationBiologyHistory.mjs';
import {glenea16} from '../scripts/lib/gleneaUnconfirmedHistory.mjs';
const {direct,rekeys}=JSON.parse(fs.readFileSync(new URL('../data/source_audits/dec23-exact-citation188-2026-12-23.json',import.meta.url)));
const prior=new Map([...direct.filter(x=>x.table==='hostplants').map(x=>[x.row.record_id,x.row]),...rekeys.filter(x=>x.table==='hostplants').map(x=>[x.after.record_id,x.after])]);
const bytes=fs.readFileSync(new URL('../normalized_data/hostplants.csv',import.meta.url));
const rows=toObjects(parseCsv(bytes.toString('utf8'))).map(({__recordIndex,...x})=>x);
const by=new Map(rows.map(x=>[x.record_id,x]));
const validate=map=>{for(const c of biology4){assert.deepEqual(map.get(c.id),c.after,c.id);assert.deepEqual(project(map.get(c.id)),c.before,c.id);assert.deepEqual(c.before,prior.get(c.id),c.id)}};
test('4 exact biological successors preserve 188 sealed reference provenance and both live mirrors',()=>{
 assert.deepEqual(bytes,fs.readFileSync(new URL('../public/hostplants.csv',import.meta.url)));assert.equal(rows.length,by.size);validate(by);
 const snapshot=structuredClone(by);
 const gleneaById=new Map(glenea16.map(c=>[c.id,c]));
 for(const [id,row] of by) {
   if(biology4.some(x=>x.id===id)) continue;
   const c=gleneaById.get(id);
   if(c) {
     assert.deepEqual(row,c.after,id);
     assert.deepEqual(project(row),c.before,id);
     assert.deepEqual(c.before,prior.get(id),id);
   } else {
     assert.strictEqual(project(row),row,id);
   }
 }
 assert.deepEqual(by,snapshot);
});
test('reversion, missing row, and each changed column fail closed',()=>{
 for(const c of biology4){const m=new Map(by);m.set(c.id,c.before);assert.throws(()=>validate(m));m.delete(c.id);assert.throws(()=>validate(m));for(const k of Object.keys(c.after)){const bad={...c.after,[k]:c.after[k]+'__altered'};assert.strictEqual(project(bad),bad);m.set(c.id,bad);assert.throws(()=>validate(m));}}
});
