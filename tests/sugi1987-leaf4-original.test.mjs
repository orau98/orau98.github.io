import {projectStdIIBamboo13PriorCsv} from './helpers/stdII-bamboo13-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';import {sugiLeaf4Fixture as f,projectSugiLeaf4PriorCsv} from './helpers/sugi-leaf4-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z);
test('four direct Sugi1987 source leaf organ fields; prior raw rows, host identity, and all independent records preserved',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));const prev=projectSugiLeaf4PriorCsv(raw),live=rows(projectStdIIBamboo13PriorCsv(raw)),prior=rows(prev),changes=new Map(f.changes.map(z=>[z.before.record_id,z])),after=new Map(live.map(z=>[z.record_id,z]));
 assert.equal(changes.size,4);assert.equal(prior.length,21998);assert.equal(live.length,21998);assert.deepEqual(live,prior.map(z=>changes.get(z.record_id)?.after||z));
 for(const z of f.changes){assert.equal(z.before.observation_type,'文献');assert.equal(z.before.plant_part,'');assert.equal(z.after.observation_type,'文献');assert.notEqual(z.after.plant_part,'');assert.equal(z.after.life_stage,'幼虫');assert.match(z.after.reference,/^日本産蛾類生態図鑑 p\. /);assert.deepEqual(z.after,{...z.before,observation_type:'文献',plant_part:z.after.plant_part,notes:z.after.notes});assert.deepEqual(after.get(z.after.record_id),z.after);assert.throws(()=>projectSugiLeaf4PriorCsv(raw.replace(z.afterRaw,z.beforeRaw)));}
 for(const z of f.retained_same_insect_rows)assert.deepEqual(after.get(z.record_id),z);
});
