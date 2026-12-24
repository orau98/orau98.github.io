import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {projectPage94Map,projectPage94Raw} from './standard-moth-note-page94-successor.mjs';
const fixtureBytes=fs.readFileSync(new URL('../../data/source_audits/standard-moth-note-page91-original-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(fixtureBytes).digest('hex'),'41292ce1ee10eb5ff2b1c123a28506000fea5a27339342394b3a177ae74e1c74');
const fixture=JSON.parse(fixtureBytes);
const sha=x=>createHash('sha256').update(x).digest('hex');
const fixed=new Map(fixture.rows.map(z=>[z.before.record_id,z]));
assert.equal(fixed.size,91);
export function projectPage91Map(input){
 const out=projectPage94Map(input);
 for(const [id,z] of fixed){assert.deepEqual(out.get(id),z.after,id);assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields,id);out.set(id,{...z.before})}
 return out;
}
export function projectPage91Raw(input){
 const raw=projectPage94Raw(input);const text=raw.toString('utf8');
 assert.equal(sha(raw),'618b5d0daf9df9bc8d4df7afb0d00a201a5065c607cc24837bfc56bf26ed3d9e');
 let out=text;
 for(const z of fixed.values()){
 const before=z.beforeRaw,after=z.afterRaw;
 assert.equal(out.split(after).length,2);out=out.replace(after,before);
 }
 assert.equal(sha(out),'66bced82c5a75de5be17a415ee5371216401466f692adfecebcdb773a0135dbe');return Buffer.from(out);
}
