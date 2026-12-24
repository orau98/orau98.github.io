import {projectSugiSaurisPriorHostCsv} from './helpers/sugi-sauris5-successor.mjs';
import test from 'node:test';import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {indexConditionSuccessorIds,projectKamikiriIndexConditionSuccessor} from './helpers/kamikiri-residual10-successor.mjs';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getHostPlantNoteCleanup,getPublicHostPlantEvidenceNotes} from '../src/utils/publicHostPlantNotes.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');const raw=read('../data/source_audits/kamikiri-residual10-original-condition-2026-12-23.json'),f=JSON.parse(raw);
const rows=p=>toObjects(parseCsv(read(p))).map(({__recordIndex,...r})=>r);
const exact=(r,e)=>Boolean(r)&&Object.keys(r).length===Object.keys(e).length&&Object.entries(e).every(([k,v])=>r[k]===v);
test('ten original longhorn record condition corrections preserve all parties and source; four uncertain records stay untouched',()=>{
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'94d0f22eca59afb83824be5e1b9ce14db6d600025c96312b85f79a7a1baf2b0b');
 assert.equal(read('../normalized_data/hostplants.csv'),read('../public/hostplants.csv'));
 assert.equal(f.changes.length,10);assert.equal(f.holds.length,4);assert.equal(new Set([...f.changes,...f.holds].map(c=>c.id)).size,14);
 const all=toObjects(parseCsv(projectSugiSaurisPriorHostCsv(read('../normalized_data/hostplants.csv')))).map(({__recordIndex,...r})=>r),by=new Map(all.map(r=>[r.record_id,r]));assert.equal(by.size,all.length);
 for(const c of f.changes){
  assert.ok(exact(by.get(c.id),c.after),c.id);
  const fields=Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]);
  assert.ok(fields.includes('notes')&&fields.every(k=>['notes','plant_part','life_stage'].includes(k)),c.id);
  assert.equal(getHostPlantNoteCleanup(c.source_proposed_note).note,c.after.notes);assert.deepEqual(getHostPlantNoteCleanup(c.after.notes).removedSegments,[]);
  assert.deepEqual(getPublicHostPlantEvidenceNotes([{notes:c.after.notes,name:c.after.plant_name,recordId:c.id}]),c.after.notes.split(' / '));
  assert.equal(getPlantRecordRole(c.before),'host');assert.equal(getPlantRecordRole(c.after),'host');
  assert.ok(c.evidence.every(e=>/^[0-9a-f]{64}$/.test(e.sha256)));
  assert.ok(!exact(c.before,c.after));for(const[k,v]of Object.entries(c.after))assert.ok(!exact({...c.after,[k]:v+'tamper'},c.after),c.id+' '+k);
 }
 for(const h of f.holds){assert.ok(exact(by.get(h.id),h.before),h.id);assert.equal(h.after,null);assert.ok(h.reason);}
 const changedPart=f.changes.filter(c=>c.before.plant_part!==c.after.plant_part);
 assert.equal(changedPart.length,6);assert.equal(changedPart.filter(c=>c.after.plant_part==='生木の枯死部').length,3);assert.equal(changedPart.filter(c=>c.after.plant_part==='樹皮下').length,2);
 const stage=f.changes.filter(c=>c.before.life_stage!==c.after.life_stage);
 assert.deepEqual(stage.map(c=>[c.id,c.before.life_stage,c.after.life_stage]),[['hostplant-909087','幼虫','成虫'],['hostplant-912473','幼虫','']]);
 assert.equal(stage[0].after.plant_part,'葉・花茎');assert.match(stage[0].after.notes,/幼生期の生態は未詳/);
 assert.match(stage[1].after.notes,/幼虫の摂食観察は明記されない/);assert.match(stage[1].after.notes,/p757 寄主一覧に両亜種/);
});

test('two original-index rows allow only the exact source-supported p483 complete successor, preserve all old 1650-row comparisons',()=>{
 const auditIds=new Set(rows('../data/source_audits/japanese-longhorn-beetles-2007-host-index.csv').filter(r=>r.decision==='include').map(r=>'host-'+r.audit_id));
 assert.deepEqual(f.changes.filter(r=>auditIds.has(r.id)).map(r=>r.id),[...indexConditionSuccessorIds]);
 const all=new Map(rows('../normalized_data/hostplants.csv').map(r=>[r.record_id,r]));
 for(const id of indexConditionSuccessorIds){
  const c=f.changes.find(r=>r.id===id);assert.deepEqual(projectKamikiriIndexConditionSuccessor(all.get(id),id),c.before);
  assert.throws(()=>projectKamikiriIndexConditionSuccessor(c.before,id),{name:'AssertionError'});
  for(const [k,v] of Object.entries(c.after))assert.throws(()=>projectKamikiriIndexConditionSuccessor({...c.after,[k]:v+'tamper'},id),{name:'AssertionError'},id+' '+k);
 }
});
