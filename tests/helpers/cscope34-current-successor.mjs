import {projectSource7PriorRaw,projectSource7PriorMap} from "./source7-production-successor.mjs";
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=name=>fs.readFileSync(new URL('../../data/source_audits/'+name,import.meta.url));
const bytes=read('cscope34-current-projection-2026-12-25.json');
assert.equal(sha(bytes),'99fe067cff39012e559d560790728f3eb4ba8f7fdfb00cbe46e9c3a76ae8d248');
export const cscope34=JSON.parse(bytes);
const source=Object.entries(cscope34.fixtures).flatMap(([name,digest])=>{const v=read(name);assert.equal(sha(v),digest);return JSON.parse(v).changes.map(({id,before,after,beforeRaw,afterRaw})=>({id,before,after,beforeRaw,afterRaw}));});
assert.deepEqual(source,cscope34.changes);assert.equal(source.length,34);assert.equal(new Set(source.map(x=>x.id)).size,34);
const rows=x=>toObjects(parseCsv(x.toString('utf8'))).map(({__recordIndex,...z})=>z);
export function projectCScope34PriorMap(input){
 const m=projectSource7PriorMap(input);for(const c of source){assert.deepEqual(m.get(c.id),c.after,c.id);m.set(c.id,{...c.before});}return m;
}
export function projectCScope34PriorRaw(input){
 const text=projectSource7PriorRaw(input,'general_notes.csv');assert.equal(sha(text),cscope34.after_sha256);
 const list=rows(text),m=new Map(list.map(x=>[x.record_id,x]));assert.equal(m.size,list.length);assert.equal(m.size,cscope34.count);
 const expected=projectCScope34PriorMap(m);let raw=text;
 for(const c of source){assert.equal(raw.split(c.afterRaw).length,2,c.id);raw=raw.replace(c.afterRaw,c.beforeRaw);}
 assert.equal(sha(raw),cscope34.before_sha256);assert.deepEqual(new Map(rows(raw).map(x=>[x.record_id,x])),expected);
 return Buffer.from(raw);
}
