import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import crypto from 'node:crypto';
import {projectPendingLatestRows} from '../scripts/lib/pendingEightHistory.mjs';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getHostPlantNoteCleanup,getPublicHostPlantEvidenceNotes} from '../src/utils/publicHostPlantNotes.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getPlantPartLabel} from '../src/utils/plantPartLabels.js';
import {priorEutetraphaAdultPartRows} from '../scripts/lib/eutetraphaAdultPartSuccessors.mjs';
import { projectPlantNamePriorRows, priorLonghornHostEvidence, readPlantNameAudit } from '../scripts/lib/plantNameHistory.mjs';
import { projectInsectNotes } from '../src/utils/insectNoteRevisions.js';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const raw=read('../data/source_audits/eutetrapha-adult-part5-original-2026-12-23.json'),f=JSON.parse(raw);
const exact=(r,e)=>Boolean(r)&&Object.keys(r).length===Object.keys(e).length&&Object.entries(e).every(([k,v])=>r[k]===v);
test('the longhorn importer checks every changed or withdrawn record without undoing other corrections', () => {
 const corrections = readPlantNameAudit().records.filter(r => (r.original ?? r.reviewed).reference === '日本産カミキリムシ');
 const other = { record_id: 'unrelated' };
 const current = [other, ...corrections.flatMap(r => r.reviewed ?? [])];
 assert.deepEqual(priorLonghornHostEvidence(current), [other, ...corrections.flatMap(r => r.original ?? [])]);
 const retained = corrections.find(r => r.record_id === 'hostplant-912531').reviewed;
 const removed = corrections.find(r => r.record_id === 'hostplant-912532').original;
 assert.throws(() => priorLonghornHostEvidence([...current, removed]), /912532/);
 assert.throws(() => priorLonghornHostEvidence([...current, retained]), /重複/);
 assert.throws(() => priorLonghornHostEvidence(current.filter(r => r !== retained)), /912531/);
 assert.throws(() => priorLonghornHostEvidence(current.map(r => r === retained ? { ...r, notes: '補足' } : r)), /912531/);
});
test('p654 species account remains visible without inferring adult feeding for either subspecies', () => {
 const rows = toObjects(parseCsv(read('../normalized_data/hostplants.csv')));
 const index = rows.filter(r => r.reference === '日本産カミキリムシ' && ['species-22988', 'species-22989'].includes(r.insect_id));
 assert.ok(index.every(r => r.life_stage !== '成虫' && r.observation_type !== '後食'));
 const western = index.filter(r => r.insect_id === 'species-22989');
 assert.deepEqual(western.map(r => r.plant_name).sort(), ['シナノキ', 'トチノキ', 'オニグルミ', 'サワグルミ', 'ヤシャブシ', 'ミズナラ'].sort());
 assert.ok(western.every(r => r.life_stage === '幼虫' && !r.notes.includes('基亜種')));
 assert.equal(index.find(r => r.record_id === 'host-KDB-0122')?.plant_name, 'アベマキ');
 const rawNotes = toObjects(parseCsv(read('../normalized_data/general_notes.csv')))
   .filter(r => ['species-22988', 'species-22989'].includes(r.insect_id) && r.reference === '日本産カミキリムシ' && r.page === '654');
 const visible = projectInsectNotes(rawNotes);
 assert.equal(visible.length, 2);
 for (const r of visible) assert.match(r.content, /亜種の区別なし.*オヒョウ、シナノキ、トチノキ.*葉柄や葉脈/);
 assert.deepEqual(projectInsectNotes(visible), visible);
 const other = rawNotes.map(r => ({ ...r, page: '655' }));
 assert.deepEqual(projectInsectNotes(other), other);
});
test('historical p654 adult petiole/vein feeding audit before separating subspecies records',()=>{
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'c45f5bda22c7732714712c09fe5e94c3c66b048092431d875bbba4440d8c2f40');
 assert.equal(read('../normalized_data/hostplants.csv'),read('../public/hostplants.csv'));
 const rows=projectPlantNamePriorRows(projectPendingLatestRows(toObjects(parseCsv(read('../normalized_data/hostplants.csv'))).map(({__recordIndex,...r})=>r),'hostplants',{strict:true})),by=new Map(rows.map(r=>[r.record_id,r]));assert.equal(by.size,rows.length);
 assert.equal(f.changes.length,5);assert.equal(f.holds.length,1);assert.equal(f.independent_preserved.length,6);
 for(const c of f.changes){
  assert.ok(exact(by.get(c.id),c.after),c.id);assert.equal(c.before.plant_part,'葉・若枝');assert.equal(c.after.plant_part,'葉柄・葉脈');
  assert.equal(c.before.observation_type,'後食');assert.equal(c.after.life_stage,'成虫');assert.deepEqual(c.after,{...c.before,plant_part:c.after.plant_part,notes:c.after.notes});
  const toRecord=r=>({name:r.plant_name,plantFamily:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,notes:r.notes});
  assert.equal(getPlantRecordRole(toRecord(c.before)),'host');assert.equal(getPlantRecordRole(toRecord(c.after)),'host');
  assert.equal(getHostPlantNoteCleanup(c.source_proposed_note).note,c.after.notes);
  assert.deepEqual(getPublicHostPlantEvidenceNotes([{notes:c.after.notes,name:c.after.plant_name,recordId:c.id}]),c.after.notes.split(' / '));
  assert.match(c.after.notes,/亜種別の観察条件は特定されていない/);
  assert.ok(c.evidence.some(e=>e.printed_pages.includes(654)));assert.ok(c.evidence.every(e=>/^[0-9a-f]{64}$/.test(e.sha256)));
  assert.ok(!exact(c.before,c.after));for(const[k,v]of Object.entries(c.after))assert.ok(!exact({...c.after,[k]:v+'tamper'},c.after),c.id+' '+k);
 }
 for(const h of f.holds)assert.ok(exact(by.get(h.id),h.before),h.id);for(const r of f.independent_preserved)assert.ok(exact(by.get(r.record_id),r),r.record_id);
 assert.deepEqual(rows.filter(r=>r.plant_part==='葉柄・葉脈').map(r=>r.record_id).sort(),f.changes.map(c=>c.id).sort());
});
test('precise new plant part has only its own English label; Japanese and old labels unchanged',()=>{
 assert.equal(getPlantPartLabel('葉柄・葉脈',true),'Petiole and leaf veins');assert.equal(getPlantPartLabel('葉柄・葉脈',false),'葉柄・葉脈');
 assert.equal(getPlantPartLabel('葉・若枝',true),'葉・若枝');assert.equal(getPlantPartLabel('葉',true),'Leaf');assert.equal(getPlantPartLabel('花蕾',true),'Flower bud');
});

test('legacy apply-state projection accepts five complete successors and rejects rollback, deletion and single-field changes',()=>{
 const rows=f.changes.map(c=>({...c.after}));const prior=f.changes.map(c=>c.before);const oldHold=f.holds[0].before;
 assert.deepEqual(priorEutetraphaAdultPartRows([...rows,oldHold],true),[...prior,oldHold]);
 assert.deepEqual(rows,f.changes.map(c=>c.after));
 assert.equal(priorEutetraphaAdultPartRows([],false).length,0);
 assert.deepEqual(priorEutetraphaAdultPartRows(prior,false),prior);
 for(const [i,c] of f.changes.entries()){
  function withOne(row){return rows.map((r,j)=>i===j?row:r)}
  assert.throws(()=>priorEutetraphaAdultPartRows(withOne(c.before),true));
  assert.throws(()=>priorEutetraphaAdultPartRows(rows.filter((r,j)=>j!==i),true));
  for(const [k,v] of Object.entries(c.after))assert.throws(()=>priorEutetraphaAdultPartRows(withOne({...c.after,[k]:v+'tamper'}),true),c.id+' '+k);
 }
});
