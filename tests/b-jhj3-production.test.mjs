import {projectButterfly7HistoricRead} from './helpers/butterfly7-production-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {buildHostPlantDataset} from '../scripts/lib/dataLiteBuilders.mjs';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getSourceLink} from '../src/utils/sourceLinks.js';
import {b3,projectB3PriorRaw,projectB3PriorBib} from './helpers/b-jhj3-production-successor.mjs';
const read=p=>projectButterfly7HistoricRead(p,fs.readFileSync(new URL('../'+p,import.meta.url),'utf8')),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...r})=>r),sha=x=>createHash('sha256').update(x).digest('hex');
const norm=r=>({name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,reference:r.reference,notes:r.notes});
test('exact three independent source records appended; full predecessor hash and tampering guard',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));const prior=projectB3PriorRaw(raw,{strict:true});const old=rows(prior),live=rows(raw);
 assert.equal(old.length,22087);assert.deepEqual(live,[...old,...b3.records]);assert.equal(live.length,22090);
 assert.ok(old.every(r=>!['species-1853','species-2827','species-4947','species-3087'].includes(r.insect_id)));
 assert.throws(()=>projectB3PriorRaw(prior,{strict:true}));
 const parsed=parseCsv(raw);
 for(const x of b3.records){const r=toObjects(parsed).find(y=>y.record_id===x.record_id);for(const [k,v] of Object.entries(x))assert.throws(()=>projectB3PriorRaw(applyEdits(raw,parsed.records,[{recordIndex:r.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'-tamper'}]),{strict:true}));}
 for(const [p,h] of Object.entries(b3.protected_sha256))assert.equal(sha(read(p)),h,p);
});
test('three positive distinct plant routes, qualified field/captive roles and page links',()=>{
 const [a,b,c]=b3.records;assert.equal(a.plant_part,'');assert.equal(a.observation_type,'飼育');assert.match(a.notes,/採集部位/);assert.equal(b.observation_type,'野外（国内）');assert.equal(b.plant_part,'葉');assert.match(b.notes,/169–170/);assert.equal(c.observation_type,'飼育');assert.equal(c.plant_part,'葉');assert.match(c.notes,/枝は野外採集部位/);
 assert.ok(b3.records.every(r=>r.life_stage==='幼虫'&&getPlantRecordRole(norm(r))==='host'));
 const d=buildHostPlantDataset(b3.records.map(r=>({id:r.insect_id,name:r.insect_id,hostPlantsDetailed:[norm(r)]})),JSON.parse(read('normalized_data/ylist-lite.json')),rows(read('normalized_data/plant_profiles.csv')));
 assert.deepEqual(d.hostPlantsMap,{'ヒメカンアオイ':['species-1853'],'モモ':['species-2827'],'ブナ':['species-4947']});
 for(const r of b3.records)assert.equal(getSourceLink(r.reference),b3.sources.find(s=>s.id===r.insect_id).url);
 assert.equal(sha(projectB3PriorBib(read('src/utils/bibliographySupplement.js'))),b3.bib_before_sha256);
});
