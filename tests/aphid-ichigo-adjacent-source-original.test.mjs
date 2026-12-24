import {projectChuho156PriorCsv} from './helpers/chuho156-h685-successor.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {projectAphidIchigoPriorCsv,aphidIchigoFixture as f} from './helpers/aphid-ichigo-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const rows=s=>toObjects(parseCsv(s)).map(({__recordIndex,...r})=>r);
test('original aphid guide p396-397: two wrong adjacent species links archived, correct species and sole actual host retained',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));
 const prior=projectAphidIchigoPriorCsv(raw),old=rows(prior),all=rows(projectChuho156PriorCsv(raw)),m=new Map(old.map(z=>[z.record_id,z])),n=new Map(all.map(z=>[z.record_id,z]));
 assert.equal(f.archived.length,2);assert.equal(f.changed.length,1);assert.equal(all.length,old.length-2);
 const A=new Set(f.archived.map(z=>z.retired.record_id)),C=new Map(f.changed.map(z=>[z.before.record_id,z.after]));
 for(const z of f.archived){assert.deepEqual(m.get(z.retired.record_id),z.retired);assert(!n.has(z.retired.record_id));assert.equal(z.retired.insect_id,'species-21287');assert.equal(n.get(z.successor_id).insect_id,'species-21249');}
 const c=f.changed[0];assert.deepEqual(m.get(c.before.record_id),c.before);assert.deepEqual(n.get(c.after.record_id),c.after);assert.deepEqual(c.changedFields,['notes']);assert.equal(c.after.plant_name,'カジイチゴ');assert(c.after.notes.includes('原文「カヂイチゴ」'));
 assert.deepEqual(all,old.filter(z=>!A.has(z.record_id)).map(z=>C.get(z.record_id)||z));for(const z of f.retained)assert.deepEqual(n.get(z.record_id),z);
 assert.throws(()=>projectAphidIchigoPriorCsv(prior));for(const z of f.archived)assert.throws(()=>projectAphidIchigoPriorCsv(raw+z.original_text));assert.throws(()=>projectAphidIchigoPriorCsv(raw.replace(c.afterRaw,c.beforeRaw)));
 const parsed=parseCsv(raw),record=toObjects(parsed).find(r=>r.record_id===c.after.record_id);for(const[k,v]of Object.entries(c.after))assert.throws(()=>projectAphidIchigoPriorCsv(applyEdits(raw,parsed.records,[{recordIndex:record.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));
});
