import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {projectJhj154MyricaPriorCsv,jhj154MyricaFixture as f} from './helpers/jhj154-myrica-successor.mjs';
import {getSourceLink} from '../src/utils/sourceLinks.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const rows=s=>toObjects(parseCsv(s)).map(({__recordIndex,...r})=>r);
test('original p61 Myrica gale exact source, one false relationship archived with complete predecessor and same-source note retained',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));
 const prior=projectJhj154MyricaPriorCsv(raw),old=rows(prior),all=rows(raw),m=new Map(old.map(z=>[z.record_id,z])),n=new Map(all.map(z=>[z.record_id,z]));
 assert.equal(f.archived.length,1);assert.equal(f.changed.length,1);assert.equal(all.length,old.length-1);
 const retired=f.archived[0].retired,c=f.changed[0];assert.deepEqual(m.get(retired.record_id),retired);assert(!n.has(retired.record_id));assert.deepEqual(m.get(c.before.record_id),c.before);assert.deepEqual(n.get(c.after.record_id),c.after);
 assert.deepEqual(c.changedFields,['reference']);assert.equal(c.after.plant_name,'ヤチヤナギ');assert.equal(retired.plant_name,'ヤマモモ');assert.equal(c.after.notes,retired.notes);
 assert.equal(getSourceLink(c.after.reference),'https://publ.moth.jp/tsushin/151-200/jhj154.pdf#page=13');
 assert.deepEqual(all,old.filter(z=>z.record_id!==retired.record_id).map(z=>z.record_id===c.before.record_id?c.after:z));for(const z of f.retained)assert.deepEqual(n.get(z.record_id),z);
 assert.throws(()=>projectJhj154MyricaPriorCsv(prior));assert.throws(()=>projectJhj154MyricaPriorCsv(raw+f.archived[0].original_text));assert.throws(()=>projectJhj154MyricaPriorCsv(raw.replace(c.afterRaw,c.beforeRaw)));
 const parsed=parseCsv(raw),record=toObjects(parsed).find(r=>r.record_id===c.after.record_id);for(const[k,v]of Object.entries(c.after))assert.throws(()=>projectJhj154MyricaPriorCsv(applyEdits(raw,parsed.records,[{recordIndex:record.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));
});
