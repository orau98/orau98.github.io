import { beforeSakabeConsolidation } from './helpers/adult-ecology-history.mjs';
import {projectJhj22Predecessor} from './helpers/jhj22-successor.mjs';
// tests/nonplant-data11-successor.test.mjs (draft; no repo writes)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {projectToPriorJhj208,projectToPriorPrey11} from './helpers/nonplant-data11-successor.mjs';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getFoodWebPlantRole} from '../src/utils/foodWebRelations.js';
import {NON_PLANT_RESOURCE_NAMES} from '../src/utils/hostResource.js';
import {getHostPlantNoteCleanup} from '../src/utils/publicHostPlantNotes.js';
const fixture=JSON.parse(fs.readFileSync(new URL('../data/source_audits/nonplant-data11-exact-2026-12-23.json',import.meta.url)));
const read=name=>toObjects(parseCsv(fs.readFileSync(new URL(name,import.meta.url),'utf8'))).map(({__recordIndex,...r})=>r);
test('all 11 independent corrections remain exact; public normalized mirror and hold match',()=>{
 const rows=beforeSakabeConsolidation(read('../normalized_data/hostplants.csv'));
 assert.deepEqual(rows,beforeSakabeConsolidation(read('../public/hostplants.csv')));
 const byId=new Map(rows.map(r=>[r.record_id,r]));
 assert.equal(byId.size,rows.length);
 assert.equal(fixture.rows.length,11);
 assert.equal(fixture.hold.length,1);
 for(const {before,after,changedFields} of fixture.rows){
   assert.deepEqual(after.record_id==='hostplant-905950'?projectJhj22Predecessor(byId.get(after.record_id)):byId.get(after.record_id),after);
   assert.deepEqual(Object.keys(before),Object.keys(after));
   assert.deepEqual(Object.keys(before).filter(k=>before[k]!==after[k]),changedFields);
   for(const field of ['record_id','insect_id','plant_name','plant_family','reference']) assert.equal(after[field],before[field]);
 }
 for(const h of fixture.hold) assert.deepEqual(byId.get(h.before.record_id),h.before);
 assert.deepEqual(byId.get('hostplant-003296'),fixture.rows[0].retainIndependentPair);
 const p=projectToPriorJhj208(rows);
 const changed=rows.filter((r,i)=>r!==p[i]).map(r=>r.record_id).sort();
 assert.deepEqual(changed,fixture.overlaps.map(r=>r.id).sort());
});
test('individual rollback and each 9-field mutant fail the successor guard',()=>{
 const rows=beforeSakabeConsolidation(read('../normalized_data/hostplants.csv')),index=new Map(rows.map((r,i)=>[r.record_id,i]));
 projectToPriorJhj208(rows);
 for(const {before,after} of fixture.rows){
   const i=index.get(after.record_id);
   const mutation=(r)=>{const m=rows.slice();m[i]=r;assert.throws(()=>projectToPriorJhj208(m),undefined,after.record_id);};
   mutation(before);
   for(const k of Object.keys(after)) mutation({...after,[k]:after[k]+'\u0001'});
 }
});

test('eight exact non-feeding/dead-leaf/lichen role corrections only; independent same-plant feeding survives',()=>{
 const rows=beforeSakabeConsolidation(read('../normalized_data/hostplants.csv'));
 const prior=projectToPriorPrey11(rows);
 const expected=new Map([
  ['hostplant-913230','collection'],['hostplant-002982','collection'],['hostplant-002983','collection'],
  ['hostplant-002980','deadLeaf'],['hostplant-002981','deadLeaf'],['hostplant-905510','deadLeaf'],
  ['hostplant-906024','other'],['hostplant-913349','other'],
 ]);
 // Snapshot the role before restoring the Set; the old role checks the live Set.
 assert(NON_PLANT_RESOURCE_NAMES.has('オオキゴケ'));
 const snapshot=data=>data.map(row=>{const record=normalizeHostRecord(row);return {record,role:getPlantRecordRole(record)};});
 const after=snapshot(rows);
 let old;
 try{NON_PLANT_RESOURCE_NAMES.delete('オオキゴケ');old=snapshot(prior);}finally{NON_PLANT_RESOURCE_NAMES.add('オオキゴケ');}
 assert.deepEqual(rows.filter(r=>r.plant_name==='オオキゴケ').map(r=>r.record_id).sort(),['hostplant-906024','hostplant-913349']);
 const actual=new Map();
 for(let i=0;i<rows.length;i++){
  const {role:oldRole}=old[i],{record:b,role:newRole}=after[i];
  if(oldRole!==newRole){
   assert.equal(oldRole,'host',rows[i].record_id);
   assert.equal(getFoodWebPlantRole(b,b.name),null,rows[i].record_id);
   actual.set(rows[i].record_id,newRole);
  }
 }
 assert.deepEqual(actual,expected);
 const independent=normalizeHostRecord(rows.find(r=>r.record_id==='hostplant-003296'));
 assert.equal(getPlantRecordRole(independent),'host');
 assert.equal(getFoodWebPlantRole(independent,independent.name),'host');
 for(const n of fixture.noteDelimiterNormalization){
  const cleanup=getHostPlantNoteCleanup(n.before);
  assert.deepEqual(cleanup.removedSegments,[]);
  assert.equal(cleanup.note,n.after);
  assert.equal(rows.find(r=>r.record_id===n.id).notes,n.after);
 }
});
