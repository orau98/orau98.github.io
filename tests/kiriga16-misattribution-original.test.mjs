import {projectColeo15PriorCsv} from './helpers/coleo15-successor.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {projectKiriga16PriorCsv,kiriga16Fixture as f} from './helpers/kiriga16-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const rows=s=>toObjects(parseCsv(s)).map(({__recordIndex,...r})=>r);
test('fifteen wrong taxon duplicate source links archived and one distinct source reassigned; genuine links preserved',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));
 const prior=projectKiriga16PriorCsv(raw),old=rows(prior),all=rows(projectColeo15PriorCsv(raw)),m=new Map(old.map(z=>[z.record_id,z])),n=new Map(all.map(z=>[z.record_id,z]));
 assert.equal(f.archived.length,15);assert.equal(f.changed.length,1);assert.equal(f.retained.length,2);assert.equal(all.length,old.length-15);
 const retired=new Set(f.archived.map(z=>z.retired.record_id)),changes=new Map(f.changed.map(z=>[z.before.record_id,z.after]));
 for(const z of f.archived){assert.deepEqual(m.get(z.retired.record_id),z.retired);assert(!n.has(z.retired.record_id));assert.deepEqual(n.get(z.retained.record_id),z.retained);assert.equal(z.retired.plant_name,z.retained.plant_name);assert.equal(z.retired.plant_family,z.retained.plant_family);assert.ok(z.retained.reference.includes('日本の冬夜蛾'));assert.equal(z.retired.notes,'');assert.equal(z.retired.plant_part,'');assert.equal(z.retired.life_stage,'');}
 for(const z of f.changed){assert.deepEqual(m.get(z.before.record_id),z.before);assert.deepEqual(n.get(z.after.record_id),z.after);assert.deepEqual(z.changedFields,['insect_id','reference']);assert.equal(z.after.insect_id,'species-6020');assert.equal(z.after.reference,'日本の冬夜蛾');assert.equal(z.after.plant_part,'');assert.equal(z.after.life_stage,'');}
 assert.deepEqual(all,old.filter(z=>!retired.has(z.record_id)).map(z=>changes.get(z.record_id)||z));
 for(const z of f.retained)assert.deepEqual(n.get(z.row.record_id),z.row);
 assert.equal(all.filter(z=>z.reference==='日本のキリガ'&&z.insect_id==='species-6017').length,2);
 assert.throws(()=>projectKiriga16PriorCsv(prior));
 for(const z of f.changed)assert.throws(()=>projectKiriga16PriorCsv(raw.replace(z.afterRaw,z.beforeRaw)));
 for(const z of f.archived)assert.throws(()=>projectKiriga16PriorCsv(raw+z.original_text));
});
