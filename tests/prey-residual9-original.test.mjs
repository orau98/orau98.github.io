import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getFoodWebPlantRole} from '../src/utils/foodWebRelations.js';
import {getHostPlantNoteCleanup,getPublicHostPlantEvidenceNotes} from '../src/utils/publicHostPlantNotes.js';
const read=name=>fs.readFileSync(new URL(name,import.meta.url),'utf8');
const raw=read('../data/source_audits/prey-residual9-original-2026-12-23.json'),fixture=JSON.parse(raw);
const rows=toObjects(parseCsv(read('../normalized_data/hostplants.csv'))).map(({__recordIndex,...r})=>r);
function check(c,row){
 assert.deepEqual(row,c.after,c.id);
 assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]),c.changedFields,c.id);
 for(const k of ['record_id','insect_id','plant_name','plant_family','reference'])assert.equal(c.before[k],c.after[k],c.id);
 assert.equal(getHostPlantNoteCleanup(row.notes).note,row.notes,c.id);
 assert.deepEqual(getPublicHostPlantEvidenceNotes([{notes:row.notes,name:row.plant_name,recordId:row.record_id}]),row.notes.split(' / '),c.id+' all source-specific evidence remains visible');
}
test('nine independent original-evidence corrections only, three unnecessary attribution edits held, prior page link retained',()=>{
 assert.equal(createHash('sha256').update(raw).digest('hex'),'c8ec877ee1ea025311e125e1d2789258a192034b96365d67510a1272e7bd983f');
 assert.equal(read('../normalized_data/hostplants.csv'),read('../public/hostplants.csv'));
 assert.equal(fixture.changes.length,9);
 const byId=new Map(rows.map(r=>[r.record_id,r]));assert.equal(rows.length,byId.size);
 for(const c of fixture.changes){
  const row=byId.get(c.id);check(c,row);assert.throws(()=>check(c,c.before),undefined,c.id+' rollback');
  for(const [k,v] of Object.entries(row))assert.throws(()=>check(c,{...row,[k]:v+'__tampered__'}),undefined,c.id+':'+k);
 }
 for(const c of fixture.holds)assert.deepEqual(byId.get(c.id),c.row);
 const corrected=byId.get('hostplant-913401');assert.match(corrected.notes,/1996年11月6日/);assert.doesNotMatch(corrected.notes,/11月16日/);
 const evidence=fixture.changes.find(c=>c.id==='hostplant-913401').evidence;assert.match(evidence,/1996年11月6日/);assert.doesNotMatch(evidence,/11月16日/);
 const leaf=byId.get('host-literature2-20261201-022');assert.equal(leaf.reference,'yoshiyasu-2014-anania pp. 146-147');assert.equal(leaf.plant_part,'葉');
});
test('only exact supported wet dead-leaf role changes, no speculative reclassification of collected larvae',()=>{
 const byId=new Map(fixture.changes.map(c=>[c.id,c]));const roles=new Map();
 for(const row of rows){const prior=byId.get(row.record_id)?.before||row;const a=getPlantRecordRole(normalizeHostRecord(prior)),b=getPlantRecordRole(normalizeHostRecord(row));if(a!==b)roles.set(row.record_id,[a,b])}
 assert.deepEqual([...roles],[['hostplant-906047',['host','deadLeaf']]]);
 const rec=normalizeHostRecord(rows.find(r=>r.record_id==='hostplant-906047'));assert.equal(getFoodWebPlantRole(rec,rec.name),null);
 for(const id of ['hostplant-906735','hostplant-913242','hostplant-913401']){const r=rows.find(x=>x.record_id===id);assert.equal(r.observation_type,'');assert.equal(r.plant_part,'');assert.equal(r.life_stage,'幼虫')}
});
