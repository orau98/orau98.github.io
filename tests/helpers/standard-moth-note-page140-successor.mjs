import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const fixture=JSON.parse(fs.readFileSync(new URL('../../data/source_audits/standard-moth-note-page140-original-2026-12-24.json',import.meta.url)));
const sha=x=>createHash('sha256').update(x).digest('hex');
const fixed=new Map(fixture.rows.map(z=>[z.before.record_id,z]));
assert.equal(fixed.size,140);
export function projectPage140Map(input){
 const out=new Map(input);
 for(const [id,z] of fixed){assert.deepEqual(out.get(id),z.after,id);assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields,id);out.set(id,{...z.before})}
 return out;
}
export function projectPage140Raw(input){
 const raw=Buffer.isBuffer(input)?input:Buffer.from(input);const text=raw.toString('utf8');
 assert.equal(sha(raw),fixture.after_sha256);
 let out=text;
 for(const z of fixed.values()){
 const before=z.beforeRaw,after=z.afterRaw;
 assert.equal(out.split(after).length,2);out=out.replace(after,before);
 }
 assert.equal(sha(out),fixture.before_sha256);return Buffer.from(out);
}
