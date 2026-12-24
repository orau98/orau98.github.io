import {projectStdIHeterolocha3PriorCsv} from './helpers/stdI-heterolocha3-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';import {stdIOcr5Fixture as f,projectStdIOcr5PriorCsv} from './helpers/stdI-ocr5-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z);
test('five original image verified plant OCR identities and plant families correct, five independent earlier source rows and all other raw rows preserved',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));const prev=projectStdIOcr5PriorCsv(raw),live=rows(projectStdIHeterolocha3PriorCsv(raw)),prior=rows(prev),changes=new Map(f.changes.map(z=>[z.before.record_id,z])),after=new Map(live.map(z=>[z.record_id,z]));
 assert.equal(changes.size,5);assert.equal(prior.length,21997);assert.equal(live.length,21997);assert.deepEqual(live,prior.map(z=>changes.get(z.record_id)?.after||z));
 for(const z of f.changes){assert.deepEqual(z.after,{...z.before,plant_name:z.after.plant_name,plant_family:z.after.plant_family});assert.notEqual(z.before.plant_name,z.after.plant_name);assert.equal(z.after.reference,'日本産蛾類標準図鑑1');assert.deepEqual(after.get(z.after.record_id),z.after);assert.deepEqual(after.get(z.independent_existing.record_id),z.independent_existing);assert.notEqual(z.independent_existing.reference,z.after.reference);assert.equal(z.after.plant_name,z.independent_existing.plant_name);assert.throws(()=>projectStdIOcr5PriorCsv(raw.replace(z.afterRaw,z.beforeRaw)));}
 for(const z of f.retained_same_insect_rows)assert.deepEqual(after.get(z.record_id),z);

});
