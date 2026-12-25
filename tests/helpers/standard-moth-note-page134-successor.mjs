import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {projectPage91Map,projectPage91Raw} from './standard-moth-note-page91-successor.mjs';
const fixtureBytes=fs.readFileSync(new URL('../../data/source_audits/standard-moth-note-page134-original-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(fixtureBytes).digest('hex'),'f36b7d5fad58388ce68f7981842771badb1ca1fe834050b3f6380a89eb5aaa24');
const fixture=JSON.parse(fixtureBytes);
const sha=x=>createHash('sha256').update(x).digest('hex');
const fixed=new Map(fixture.rows.map(z=>[z.before.record_id,z]));
assert.equal(fixed.size,134);
export function projectPage134Map(input){
 const out=projectPage91Map(input);
 for(const [id,z] of fixed){assert.deepEqual(out.get(id),z.after,id);assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields,id);out.set(id,{...z.before})}
 return out;
}
export function projectPage134Raw(input){
 const raw=projectPage91Raw(input);const text=raw.toString('utf8');
 assert.equal(sha(raw),'66bced82c5a75de5be17a415ee5371216401466f692adfecebcdb773a0135dbe');
 let out=text;
 for(const z of fixed.values()){
 const before=z.beforeRaw,after=z.afterRaw;
 assert.equal(out.split(after).length,2);out=out.replace(after,before);
 }
 assert.equal(sha(out),'a2829287cc98831f33c8bf7262cc4affae83e1348339028d34e0b87e8e22af3a');return Buffer.from(out);
}
