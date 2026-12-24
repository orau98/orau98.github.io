import {projectPage60Map,projectPage60Raw} from './standard-moth-note-page60-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const fixtureBytes=fs.readFileSync(new URL('../../data/source_audits/standard-moth-note-text5-original-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(fixtureBytes).digest('hex'),'f7882afaf13d66624bd21506929da161fdfd5a404f90265132cb37f5e043889c');
const fixture=JSON.parse(fixtureBytes);
const sha=x=>createHash('sha256').update(x).digest('hex');
const fixed=new Map(fixture.rows.map(z=>[z.before.record_id,z]));
assert.equal(fixed.size,5);
export function projectText5Map(input){
 const out=projectPage60Map(input);
 for(const [id,z] of fixed){assert.deepEqual(out.get(id),z.after,id);assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields,id);out.set(id,{...z.before})}
 return out;
}
export function projectText5Raw(input){
 const raw=projectPage60Raw(input);const text=raw.toString('utf8');
 assert.equal(sha(raw),'6061bb0fbccf45ac2e3916fd7cd63a117818ae17ba5fc6fb45353c555f7eb1a5');
 let out=text;
 for(const z of fixed.values()){
 const before=Object.values(z.before).join(',')+'\r\n',after=Object.values(z.after).join(',')+'\r\n';
 assert.equal(out.split(after).length,2);out=out.replace(after,before);
 }
 assert.equal(sha(out),'8cd7ac4eccb5b3892f34723143c0f293cd2a0ca892a24d606a3b878e2665801e');return Buffer.from(out);
}
