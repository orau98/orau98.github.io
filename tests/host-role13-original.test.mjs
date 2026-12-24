import {projectStdIIIAdjacent12PriorCsv} from './helpers/stdIII-adjacent12-successor.mjs';
import fs from 'node:fs';import test from 'node:test';import assert from 'node:assert/strict';
import{parseCsv,toObjects}from '../scripts/lib/csvQuality.mjs';
import{hostRole13Fixture as f,projectHostRole13PriorCsv}from './helpers/host-role13-successor.mjs';
import{normalizeHostRecord}from '../src/utils/hostRecord.js';import{getPlantRecordRole}from '../src/utils/flowerVisitPlants.js';
import{getReferenceMetaList}from '../src/utils/sourceLinks.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...r})=>r);
test('thirteen original source roles/parts/stages: exact whole-CSV predecessor; direct evidence retained alongside existing records',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));
 const live=rows(projectStdIIIAdjacent12PriorCsv(raw)),prior=rows(projectHostRole13PriorCsv(raw)),changes=new Map(f.changes.map(z=>[z.before.record_id,z.after]));
 assert.equal(f.changes.length,13);assert.equal(live.length,prior.length);assert.deepEqual(live,prior.map(z=>changes.get(z.record_id)||z));
 const m=new Map(live.map(z=>[z.record_id,z]));for(const z of f.changes){
  assert.deepEqual(m.get(z.after.record_id),z.after);assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields);
  for(const k of ['record_id','insect_id','plant_name','plant_family'])assert.equal(z.before[k],z.after[k]);
  const old=normalizeHostRecord(z.before),neu=normalizeHostRecord(z.after);
  assert.equal(getPlantRecordRole(old),'host');assert.equal(getPlantRecordRole(neu),z.after.record_id==='hostplant-909879'?'collection':'host');
  assert.throws(()=>projectHostRole13PriorCsv(raw.replace(z.afterRaw,z.beforeRaw)));
 }
 assert.deepEqual(getReferenceMetaList(m.get('hostplant-907287').reference).map(z=>z.link),['https://publ.moth.jp/tinea/tinea21-2.pdf#page=15','https://publ.moth.jp/tsushin/201-250/jhj250.pdf#page=3']);
 assert.equal(m.get('hostplant-909879').life_stage,'');assert.match(m.get('hostplant-909879').notes,/シラホシカミキリ属によるかは未確認/);
 assert.equal(m.get('hostplant-002911').plant_part,'');assert.equal(m.get('hostplant-002912').plant_part,'花');
 assert.equal(m.get('hostplant-906713').plant_part,'葉・花蕾');assert.equal(m.get('host-citation-1987-140-004411').plant_part,'新芽');
});
