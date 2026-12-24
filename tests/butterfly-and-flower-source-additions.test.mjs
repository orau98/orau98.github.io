import {projectJhj40Predecessor} from './helpers/jhj40-successor.mjs';
import {projectOldButterflyFlowerRole,checkButterflyFlowerBiologySuccessor} from '../scripts/lib/butterflyFlowerBiologyHistory.mjs';
import {flowerCompletenessSuccessorState,restoreFlowerCompletenessPreimage} from '../scripts/lib/flowerCompletenessSuccessor.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import crypto from 'node:crypto';
import Papa from 'papaparse';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getHostPlantNoteCleanup,getPublicHostPlantEvidenceNotes} from '../src/utils/publicHostPlantNotes.js';
const raw = fs.readFileSync(new URL('../normalized_data/hostplants.csv',import.meta.url));
const ledgerBytes = fs.readFileSync(new URL('../data/source_audits/butterfly-and-flower-source-additions-2026-12-23.json',import.meta.url));
const ledger = JSON.parse(ledgerBytes);
const csv = Papa.parse(raw.toString('utf8'),{header:true,skipEmptyLines:true}).data;
const rows = new Map(csv.map(x=>[x.record_id,x]));
const all = [...ledger.butterfly_source_records.map(x=>x.record),...ledger.flower_source_records.map(x=>x.after)];
const sameRole = (r,s) => r.insect_id===s.insect_id&&r.plant_name===s.plant_name&&r.plant_part===s.plant_part&&r.life_stage===s.life_stage;
test('136 source-backed additions preserve exact records, evidence conditions, and public mirror',()=>{
  assert.equal(crypto.createHash('sha256').update(ledgerBytes).digest('hex'),'efb10a5ae01e0cbee4c3ce29631a7dd0c61e9362448ade0282150db60bdb26fa');
  assert.equal(ledger.butterfly_source_records.length,90);
  assert.equal(ledger.flower_source_records.length,46);
  assert.equal(ledger.withheld_taxonomy_records.length,14);
  for(const withheld of ledger.withheld_taxonomy_records){
    assert.ok(['species-20262','species-20354','species-20251'].includes(withheld.record.insect_id));
    assert.ok(/Yago et al.2008|Toussaint et al.2015|Hasegawa & Saito2014/.test(withheld.hold_reason));
    assert.equal(rows.has(withheld.record.record_id),false);
  }
  assert.equal(new Set(all.map(r=>r.record_id)).size,136);
  assert.equal(rows.size,csv.length);
  assert.deepEqual(raw,fs.readFileSync(new URL('../public/hostplants.csv',import.meta.url)));
  for(const r of all){
    assert.deepEqual(rows.get(r.record_id),r,r.record_id);
    assert.equal(csv.filter(x=>sameRole(x,r)).length,1,r.record_id);
    assert.equal(getHostPlantNoteCleanup(r.notes).note,r.notes,r.record_id);
    assert.equal(getPublicHostPlantEvidenceNotes([{notes:r.notes,name:r.plant_name}]).join(' / '),r.notes,r.record_id);
    const role=getPlantRecordRole(normalizeHostRecord(r));
    assert.equal(role,r.life_stage==='成虫'?'flower':'host',r.record_id);
  }
});
test('different biological relations remain separate and no source-established subspecies is duplicated',()=>{
  for(const x of ledger.flower_source_records){
    for(const old of x.existing_same_pair_other_roles_preserve)assert.deepEqual(projectOldButterflyFlowerRole(projectJhj40Predecessor(rows.get(old.record_id))),old);
  }
  checkButterflyFlowerBiologySuccessor(csv);
  assert.equal(ledger.prohibited.length,7);
  for(const x of ledger.prohibited){
    assert.deepEqual(rows.get(x.existing_exact_subspecies_row.record_id),x.existing_exact_subspecies_row);
    assert.equal(csv.filter(r=>sameRole(r,x.do_not_insert)).length,0,x.do_not_insert.record_id);
  }
});

test('historic flower source count increases only by the exact sealed successor; each missing or tampered row fails',()=>{
  assert.deepEqual(flowerCompletenessSuccessorState(csv),{stage:'after',net:46});
  const previous=restoreFlowerCompletenessPreimage(csv);
  assert.deepEqual(flowerCompletenessSuccessorState(previous),{stage:'before',net:0});
  const source='花を訪れる蛾たち　知られざる姿を求めて';
  assert.equal(csv.filter(r=>r.reference===source).length,3173);
  assert.equal(previous.filter(r=>r.reference===source).length,3127);
  for(const {after} of ledger.flower_source_records){
    assert.throws(()=>flowerCompletenessSuccessorState(csv.filter(r=>r.record_id!==after.record_id)),/partial or differs/);
    assert.throws(()=>flowerCompletenessSuccessorState(csv.map(r=>r.record_id===after.record_id?{...r,plant_name:'未確認'}:r)),/partial or differs/);
  }
});
