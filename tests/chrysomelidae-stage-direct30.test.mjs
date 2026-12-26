import {projectTakizawaPriorRows} from './helpers/twentieth-takizawa-successor.mjs';
import {projectGuard30Predecessor} from '../scripts/lib/guard30History.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getHostPlantNoteCleanup} from '../src/utils/publicHostPlantNotes.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {getSourceLink,getReferenceMetaList} from '../src/utils/sourceLinks.js';
import {additionalBibliography} from '../src/utils/bibliographySupplement.js';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const fixtureBytes=read('../data/source_audits/chrysomelidae-stage-direct30-2026-12-24.json'),fixture=JSON.parse(fixtureBytes);
const readRows=p=>toObjects(parseCsv(read(p))).map(({__recordIndex,...r})=>r);
const byId=new Map(fixture.changes.map(c=>[c.id,c]));
function verify(rows){
 const rowsById=new Map(rows.map(r=>[r.record_id,r]));assert.equal(rowsById.size,rows.length);
 for(const c of fixture.changes){
  assert.deepEqual(rowsById.get(c.id),c.after,c.id);
  assert.equal(Object.keys(c.before).length,9);
  assert.equal(Object.keys(c.after).length,9);
  assert.equal(getHostPlantNoteCleanup(c.after.notes).note,c.after.notes);
  assert.equal(getPlantRecordRole(normalizeHostRecord(c.after)),getPlantRecordRole(normalizeHostRecord(c.before)));
  for(const k of ['record_id','insect_id','plant_name','plant_family','plant_part'])assert.equal(c.before[k],c.after[k],c.id+': '+k);
  if(c.id!=='hostplant-006873')assert.equal(c.before.reference,c.after.reference);
  if(c.id!=='hostplant-900386')assert.equal(c.after.observation_type,c.before.observation_type);
  for(const independent of c.preserved_independent_rows)assert.deepEqual(rowsById.get(independent.record_id),byId.get(independent.record_id)?.after||independent);
 }
}
test('30 original chrysomelid stage corrections are exact, retain relationships and preserve independent evidence',()=>{
 assert.equal(createHash('sha256').update(fixtureBytes).digest('hex'),'d3f89b323f2ecc3b436bd55295139c2607abffe605a2af6303b8bd366c66f17f');
 assert.equal(byId.size,30);assert.equal(fixture.changes.length,30);
 assert.equal(read('../normalized_data/hostplants.csv'),read('../public/hostplants.csv'));
 const rows=projectTakizawaPriorRows(readRows('../normalized_data/hostplants.csv'),'hostplants');
 verify(rows);
 for(const c of fixture.changes){assert.deepEqual(projectGuard30Predecessor(c.after),c.before);assert.throws(()=>projectGuard30Predecessor(c.before));for(const k of Object.keys(c.after).filter(k=>k!=='record_id'))assert.throws(()=>projectGuard30Predecessor({...c.after,[k]:c.after[k]+'tamper'}));}
 const ids=new Map(rows.map((r,i)=>[r.record_id,i]));
 for(const c of fixture.changes){
  const i=ids.get(c.id),save=rows[i];
  rows[i]=c.before;assert.throws(()=>verify(rows),undefined,c.id);
  for(const k of Object.keys(c.after)){rows[i]={...c.after,[k]:c.after[k]+'tamper'};assert.throws(()=>verify(rows),undefined,c.id+' '+k)}
  rows[i]=save;
 }
 const rice=byId.get('hostplant-006873'),newRef=rice.after.reference.split(';').map(s=>s.trim());
 assert.equal(newRef[1],rice.before.reference);
 assert.deepEqual(additionalBibliography.find(x=>x.key===fixture.new_bibliography.key),fixture.new_bibliography);
 assert.equal(getSourceLink(newRef[0]),fixture.new_bibliography.pageLinks['p. 79']);
 assert.ok(getReferenceMetaList(rice.after.reference).some(s=>s.link===fixture.new_bibliography.pageLinks['p. 79']));
 assert.equal(getSourceLink(rice.before.reference),getSourceLink(newRef[1]));
});
