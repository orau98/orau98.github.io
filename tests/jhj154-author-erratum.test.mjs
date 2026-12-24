import {projectOku1075PriorCsv} from './helpers/baldizzone-oku1990-1075-successor.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {projectJhj154PriorCsv,jhj154Fixture as f} from './helpers/jhj154-erratum-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const rows=s=>toObjects(parseCsv(s)).map(({__recordIndex,...r})=>r);
test('explicit original author correction archives one erroneous host and retains true original field event',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));
 const prior=projectJhj154PriorCsv(raw),old=rows(prior),all=rows(projectOku1075PriorCsv(raw)),m=new Map(old.map(z=>[z.record_id,z])),n=new Map(all.map(z=>[z.record_id,z]));
 assert.equal(f.archived.length,1);assert.equal(f.changed.length,1);assert.equal(all.length,old.length-1);
 const retired=f.archived[0].retired,change=f.changed[0];assert.deepEqual(m.get(retired.record_id),retired);assert(!n.has(retired.record_id));assert.deepEqual(m.get(change.before.record_id),change.before);assert.deepEqual(n.get(change.after.record_id),change.after);
 assert.equal(change.after.insect_id,'species-6021');assert.equal(change.after.plant_name,'ホザキシモツケ');assert.equal(change.after.plant_part,'');assert.equal(change.after.observation_type,'野外（国内）');assert.equal(change.after.life_stage,'幼虫');assert(change.after.reference.includes('ga-tsushin-154-ogi-lithomoia-1989 p. 60'));assert(change.after.notes.includes('誤記'));
 assert.deepEqual(all,old.filter(z=>z.record_id!==retired.record_id).map(z=>z.record_id===change.before.record_id?change.after:z));for(const z of f.retained)assert.deepEqual(n.get(z.record_id),z);
 assert.throws(()=>projectJhj154PriorCsv(prior));assert.throws(()=>projectJhj154PriorCsv(raw+f.archived[0].original_text));assert.throws(()=>projectJhj154PriorCsv(raw.replace(change.afterRaw,change.beforeRaw)));
});
