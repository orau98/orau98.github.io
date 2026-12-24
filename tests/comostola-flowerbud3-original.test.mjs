import test from 'node:test';import fs from 'node:fs';import crypto from 'node:crypto';import assert from 'node:assert/strict';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {getQuizHostPlantRecords} from '../src/utils/quiz.js';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const raw=read('../data/source_audits/comostola-flowerbud3-original-2026-12-23.json'),f=JSON.parse(raw);
const old=read('../data/source_audits/japanese-standard-moth-guides-hostplant-integrity-2026-07-12.json'),audit=JSON.parse(old);
const rows=p=>toObjects(parseCsv(read(p))).map(({__recordIndex,...r})=>r);
const hosts=rows('../normalized_data/hostplants.csv'),insects=rows('../normalized_data/insects.csv');
const map=new Map(hosts.map(r=>[r.record_id,r]));
test('three primary-image flower-bud OCR corrections supersede exact historical row errors without changing any other field or prior seal',()=>{
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'24a0d751c2b30ee4a21f608707180c84925d555103b19704b0864c63e4e42825');
 assert.equal(crypto.createHash('sha256').update(old).digest('hex'),f.old_fixture_sha256);
 assert.equal(read('../normalized_data/hostplants.csv'),read('../public/hostplants.csv'));
 assert.deepEqual(f.changes.map(c=>c.id),['hostplant-001375','hostplant-001376','hostplant-001378']);
 for(const c of f.changes){
  assert.deepEqual(audit.actions.find(r=>r.record_id===c.id).after,c.before);
  assert.deepEqual(map.get(c.id),c.after);
  assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]),['plant_part']);
  assert.equal(c.before.plant_part,'花盤');assert.equal(c.after.plant_part,'花蕾');assert.equal(c.after.life_stage,'幼虫');
  assert.equal(getPlantRecordRole(c.before),'host');assert.equal(getPlantRecordRole(c.after),'host');
 }
 const species=insects.filter(r=>r.insect_id==='species-3974');
 const target=hosts.filter(r=>r.insect_id==='species-3974');
 const ids=new Map(f.changes.map(c=>[c.id,c]));
 const convert=data=>Object.values(convertNormalizedDataToStandardFormat(species,data,[])).flat()[0];
 const a=convert(target.map(r=>ids.get(r.record_id)?.before||r)),b=convert(target);
 assert.deepEqual(a.hostPlants,b.hostPlants);
 assert.deepEqual(a.hostPlantsDetailed.map(r=>ids.has(r.recordId)?{...r,plantPart:'花蕾'}:r),b.hostPlantsDetailed);
 assert.deepEqual(getQuizHostPlantRecords(a).map(r=>r.name),getQuizHostPlantRecords(b).map(r=>r.name));
});
