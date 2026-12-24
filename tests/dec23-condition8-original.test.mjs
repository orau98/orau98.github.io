import {projectHostRole13PriorCsv} from './helpers/host-role13-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {condition8Fixture as fixture,assertCondition8Current,projectCondition8} from './helpers/condition8-successor.mjs';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getSourceLink,getReferenceMetaList} from '../src/utils/sourceLinks.js';
import {getHostPlantNoteCleanup} from '../src/utils/publicHostPlantNotes.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const rows=toObjects(parseCsv(projectHostRole13PriorCsv(read('normalized_data/hostplants.csv')))).map(({__recordIndex,...r})=>r);
test('eight original-image host condition corrections preserve identity, source, roles, and both mirrors',()=>{
 assert.equal(read('normalized_data/hostplants.csv'),read('public/hostplants.csv'));
 assertCondition8Current(rows);
 const prior=projectCondition8(rows,'all');
 const m=new Map(rows.map(r=>[r.record_id,r]));
 for(const {before,after,changedFields} of fixture.changes){
  assert.deepEqual(Object.keys(before).filter(k=>before[k]!==after[k]),changedFields);
  for(const k of ['record_id','insect_id','plant_name','plant_family','reference'])assert.equal(before[k],after[k]);
  assert.equal(getPlantRecordRole(normalizeHostRecord(before)),'host');
  assert.equal(getPlantRecordRole(normalizeHostRecord(after)),'host');
  assert.ok(getSourceLink(after.reference));
  assert.deepEqual(getReferenceMetaList(after.reference),getReferenceMetaList(before.reference));
 }
 assert.deepEqual(rows.filter((r,i)=>r!==prior[i]).map(r=>r.record_id).sort(),fixture.changes.map(r=>r.after.record_id).sort());
 assert.deepEqual(m.get(fixture.retain[0].before.record_id),fixture.retain[0].before);
 assert.equal(m.get('hostplant-913423').life_stage,'');
 for(const n of fixture.noteDelimiterNormalization){
  const cleanup=getHostPlantNoteCleanup(n.before);assert.deepEqual(cleanup.removedSegments,[]);
  assert.equal(cleanup.note,n.after);
 }
 const roles=rows.map(r=>getPlantRecordRole(normalizeHostRecord(r)));
 assert.deepEqual(prior.map(r=>getPlantRecordRole(normalizeHostRecord(r))),roles);
});
test('each exact condition successor rejects rollback and tampering in every field before old history projection',()=>{
 const m=new Map(rows.map((r,i)=>[r.record_id,i]));
 for(const {before,after} of fixture.changes){
  const i=m.get(after.record_id);
  for(const altered of [before,...Object.keys(after).map(k=>({...after,[k]:after[k]+'改変'}))]){
   const copy=rows.slice();copy[i]=altered;
   for(const group of ['citation113','jhj208','all'])assert.throws(()=>projectCondition8(copy,group),{name:'AssertionError'},after.record_id);
  }
 }
 for(const [key,expected] of [['citation113',4],['jhj208',3]]){const projected=projectCondition8(rows,key);assert.equal(rows.filter((r,i)=>r!==projected[i]).length,expected);}
});
