import {projectText5Map,projectText5Raw} from './standard-moth-note-text5-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const fixture=JSON.parse(fs.readFileSync(new URL('../../data/source_audits/longhorn-page-batch3-original-2026-12-24.json',import.meta.url)));
const sha=x=>createHash('sha256').update(x).digest('hex');
const fixed=new Map(fixture.rows.map(z=>[z.before.record_id,z]));
assert.equal(fixed.size,107);
export function projectLonghornPage3Map(input){
 const out=projectText5Map(input);
 for(const [id,z] of fixed){assert.deepEqual(out.get(id),z.after,id);assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields,id);out.set(id,{...z.before})}
 return out;
}
export function projectLonghornPage3Raw(input){
 const raw=projectText5Raw(input);const text=raw.toString('utf8');
 assert.equal(sha(raw),'8cd7ac4eccb5b3892f34723143c0f293cd2a0ca892a24d606a3b878e2665801e');
 let out=text;
 for(const z of fixed.values()){
 const before=z.beforeRaw,after=z.afterRaw;
 assert.equal(out.split(after).length,2);out=out.replace(after,before);
 }
 assert.equal(sha(out),'c1c5ea0bbbe2a00fa11abc2a0d6717a527597da22bde956b749368762e6e6474');return Buffer.from(out);
}
