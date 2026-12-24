import {projectStdIIIYponoRole11PriorCsv} from './helpers/stdIII-ypono-role11-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';import {stdIThetidia1Fixture as f,projectStdIThetidia1PriorCsv} from './helpers/stdI-thetidia1-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z);
test('one exact Thetidia smaragdaria genus-only and negative feeding scope correction; all other rows byte-exact',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));const prev=projectStdIThetidia1PriorCsv(raw),live=rows(projectStdIIIYponoRole11PriorCsv(raw)),prior=rows(prev),changes=new Map(f.changes.map(z=>[z.before.record_id,z])),after=new Map(live.map(z=>[z.record_id,z]));
 assert.equal(changes.size,1);assert.equal(prior.length,21994);assert.equal(live.length,21994);assert.deepEqual(live,prior.map(z=>changes.get(z.record_id)?.after||z));
 for(const z of f.changes){assert.deepEqual(z.after,{...z.before,plant_name:z.after.plant_name,plant_part:"",notes:z.after.notes});assert.notEqual(z.before.plant_name,z.after.plant_name);assert.equal(z.after.reference,'日本産蛾類標準図鑑1');assert.deepEqual(after.get(z.after.record_id),z.after);assert.equal(z.before.plant_family,z.after.plant_family);assert.equal(z.after.insect_id,'species-3968');assert.equal(z.after.plant_name,'ヨモギ属');assert.equal(z.after.plant_part,'');assert.match(z.after.notes,/普通のヨモギは食べない/);assert.equal(live.filter(x=>x.insect_id==='species-3968').length,1);assert.throws(()=>projectStdIThetidia1PriorCsv(raw.replace(z.afterRaw,z.beforeRaw)));}
 for(const z of f.retained_same_insect_rows)assert.deepEqual(after.get(z.record_id),z);

});
