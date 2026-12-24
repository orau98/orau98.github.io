import {applyFollowupHostSuccessor,projectFollowupHosts} from '../scripts/lib/sugi1987.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {condition4Fixture,projectCondition4,projectCondition4Row} from './helpers/condition4-successor.mjs';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getReferenceMetaList} from '../src/utils/sourceLinks.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const rows=toObjects(parseCsv(read('normalized_data/hostplants.csv'))).map(({__recordIndex,...r})=>r);
test('four original condition-only records preserve all roles, identities, sources and mirrors',()=>{
 assert.equal(read('normalized_data/hostplants.csv'),read('public/hostplants.csv'));
 const prior=projectCondition4(rows,'all');
 assert.equal(condition4Fixture.changes.length,4);
 for(const c of condition4Fixture.changes){
  assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]),c.fields);
  for(const k of ['record_id','insect_id','plant_name','plant_family','reference','notes'])assert.equal(c.before[k],c.after[k]);
  assert.equal(getPlantRecordRole(normalizeHostRecord(c.before)),'host');
  assert.equal(getPlantRecordRole(normalizeHostRecord(c.after)),'host');
  assert.deepEqual(getReferenceMetaList(c.after.reference),getReferenceMetaList(c.before.reference));
 }
 assert.deepEqual(rows.filter((r,i)=>r!==prior[i]).map(r=>r.record_id).sort(),condition4Fixture.changes.map(c=>c.id).sort());
 assert.deepEqual(prior.map(r=>getPlantRecordRole(normalizeHostRecord(r))),rows.map(r=>getPlantRecordRole(normalizeHostRecord(r))));
 const birch=condition4Fixture.changes.find(r=>r.id==='hostplant-907311');
 assert.equal(birch.after.plant_part,'','organ not stated in original');
});
test('three historical exact row seals admit only the respective condition-only successor, rollback and all-field tampering rejected',()=>{
 const index=new Map(rows.map((r,i)=>[r.record_id,i]));
 for(const c of condition4Fixture.changes){
  const ii=index.get(c.id);
  for(const bad of [c.before,...Object.entries(c.after).map(([k,v])=>({...c.after,[k]:v+'__tampered__'}))]){
   const copy=rows.slice();copy[ii]=bad;
   assert.throws(()=>projectCondition4(copy,'all'),{name:'AssertionError'},c.id);
  }
 }
 for(const [scope,ids] of Object.entries(condition4Fixture.historical)){
  const projected=projectCondition4(rows,scope);
  assert.deepEqual(rows.filter((r,i)=>r!==projected[i]).map(r=>r.record_id).sort(),[...ids].sort());
  for(const id of ids){
   const c=condition4Fixture.changes.find(r=>r.id===id);
   assert.deepEqual(projectCondition4Row(rows[index.get(id)],c.before,scope),c.before);
   assert.throws(()=>projectCondition4Row(c.before,c.before,scope));
   for(const [k,v] of Object.entries(c.after))assert.throws(()=>projectCondition4Row({...c.after,[k]:v+'__tampered__'},c.before,scope));
  }
 }
});

test('exact later Yokota field observation is projected from the frozen Sugi follow-up ledger',()=>{
 const id='host-refcheck-yokota-2024-kawasaki-notodontidae-1';
 const c=condition4Fixture.changes.find(r=>r.id===id);
 assert.deepEqual(applyFollowupHostSuccessor(c.before),c.after);
 assert.deepEqual(projectFollowupHosts().get(id),c.after);
 assert.throws(()=>applyFollowupHostSuccessor(c.after),{name:'AssertionError'});
 for(const [k,v] of Object.entries(c.before))if(k!=='record_id')assert.throws(()=>applyFollowupHostSuccessor({...c.before,[k]:v+'__tampered__'}),{name:'AssertionError'},k);
});
