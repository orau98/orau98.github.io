import {projectStdIOcr5PriorCsv} from './helpers/stdI-ocr5-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';import {stdIIHowquaRole11Fixture as f,projectStdIIHowquaRole11PriorCsv} from './helpers/stdII-howqua-role11-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z);
test('eleven exact source-listed Spilarctia howqua rearing records retain the original larval evidence, leave plant part unspecified, and protect all other records',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));const prev=projectStdIIHowquaRole11PriorCsv(raw),live=rows(projectStdIOcr5PriorCsv(raw)),prior=rows(prev),changes=new Map(f.changes.map(z=>[z.before.record_id,z])),after=new Map(live.map(z=>[z.record_id,z]));
 assert.equal(changes.size,11);assert.equal(prior.length,21997);assert.equal(live.length,21997);assert.deepEqual(live,prior.map(z=>changes.get(z.record_id)?.after||z));
 for(const z of f.changes){assert.equal(z.before.observation_type,'野外（国内）');assert.equal(z.after.observation_type,'飼育');assert.equal(z.after.plant_part,'');assert.equal(z.after.life_stage,'幼虫');assert.equal(z.after.reference,z.before.reference);assert.equal(z.after.insect_id,'species-4849');assert.equal(z.before.plant_name,z.after.plant_name);assert.deepEqual(after.get(z.after.record_id),z.after);assert.throws(()=>projectStdIIHowquaRole11PriorCsv(raw.replace(z.afterRaw,z.beforeRaw)));}
 assert.deepEqual(after.get(f.hold.record_id),f.hold);for(const z of f.retained_same_insect_rows)assert.deepEqual(after.get(z.record_id),z);
});
