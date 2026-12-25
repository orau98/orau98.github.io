import {projectSource7PriorRaw} from "./helpers/source7-production-successor.mjs";
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import Papa from 'papaparse';
import {getNonFeedingPlantType,isCollectionPlantRecord} from '../src/utils/hostResource.js';
import {buildHostPlantDataset} from '../scripts/lib/dataLiteBuilders.mjs';
import {additionalBibliography} from '../src/utils/bibliographySupplement.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const f=JSON.parse(read('data/source_audits/original-source7-production-2026-12-25.json'));
const rows=p=>Papa.parse(read('normalized_data/'+p),{header:true,skipEmptyLines:true}).data;
test('verified seven original-source records and unique source entries are retained exactly',()=>{
 for(const [p,records] of Object.entries(f.records)){
  const a=rows(p);assert.deepEqual(a.filter(x=>records.some(r=>r.record_id===x.record_id)),records);
  assert.equal(read('normalized_data/'+p),read('public/'+p));
  const live=read('normalized_data/'+p);const prior=projectSource7PriorRaw(live,p,{strict:true});assert.throws(()=>projectSource7PriorRaw(prior,p,{strict:true}));
  for(const record of records)assert.throws(()=>projectSource7PriorRaw(live.replace(record.record_id,record.record_id+'-tamper'),p,{strict:true}));
 }
 assert.equal(f.records['hostplants.csv'].length,6);assert.equal(f.records['general_notes.csv'].length,1);
 for(const k of f.bib_keys)assert.equal(additionalBibliography.filter(v=>v.key===k).length,1,k);
});
test('fig emergence is collection only; dead reed feeding is explicitly dead stem, and gall emergence is note only',()=>{
 const host=f.records['hostplants.csv'],fig=host.find(r=>r.insect_id==='species-1011'),reed=host.find(r=>r.insect_id==='species-1173');
 assert.equal(fig.observation_type,'摂食未確認');assert.equal(getNonFeedingPlantType(fig),'摂食未確認');assert.ok(isCollectionPlantRecord(fig));
 assert.equal(fig.plant_part,'花嚢');assert.equal(fig.life_stage,'');
 assert.equal(reed.observation_type,'野外（国内）');assert.equal(reed.plant_part,'枯れた茎内部');assert.equal(reed.life_stage,'幼虫');
 assert.ok(!host.some(r=>r.insect_id==='species-1007'));
 assert.match(f.records['general_notes.csv'][0].content,/具体的な摂食物は明示されていない/);
 const profile=rows('plant_profiles.csv'),ylist=JSON.parse(read('normalized_data/ylist-lite.json'));
 const inputs=host.map(r=>({id:r.insect_id,name:r.insect_id,hostPlantsDetailed:[{name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,notes:r.notes}]}));
 const result=buildHostPlantDataset(inputs,ylist,profile);
 assert.ok(!Object.values(result.hostPlantsMap).flat().includes('species-1011'));
 for(const id of ['species-2557','species-5185','species-1173'])assert.ok(Object.values(result.hostPlantsMap).flat().includes(id),id);
});
