import {projectSigeruiPriorCsv} from './helpers/tominaga2020-sigerui-successor.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {projectH30140Predecessor,projectH30140PriorCsv,suckerFixture as f} from './helpers/hamaki3-sucker-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('Nasu2024 source explicitly records Castanopsis basal shoots, not an invented leaf or new condition',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));const all=toObjects(parseCsv(projectSigeruiPriorCsv(raw))).map(({__recordIndex,...r})=>r);
 assert.equal(all.length,22084);assert.equal(Object.keys(f.before).length,9);assert.deepEqual(f.after,{...f.before,plant_part:'ひこばえ'});assert.equal(f.before.plant_part,'');
 assert.deepEqual(all.filter(r=>r.insect_id===f.after.insect_id&&r.plant_name===f.after.plant_name),[f.after]);
 const role=r=>getPlantRecordRole({name:r.plant_name,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,notes:r.notes});assert.equal(role(f.before),'host');assert.equal(role(f.after),'host');
 assert.deepEqual(projectH30140Predecessor(f.after),f.before);assert.throws(()=>projectH30140Predecessor(f.before));
 for(const[k,v]of Object.entries(f.after).filter(([k])=>k!=='record_id'))assert.throws(()=>projectH30140Predecessor({...f.after,[k]:v+'tamper'}));
 const prior=projectH30140PriorCsv(raw);assert.equal(createHash('sha256').update(prior).digest('hex'),f.before_host_csv_sha256);assert.throws(()=>projectH30140PriorCsv(prior));
});
