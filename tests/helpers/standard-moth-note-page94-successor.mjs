import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {projectPage89Map,projectPage89Raw} from './standard-moth-note-page89-successor.mjs';
const fixtureBytes=fs.readFileSync(new URL('../../data/source_audits/standard-moth-note-page94-original-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(fixtureBytes).digest('hex'),'55476c2de51452e447b8667328dd7009b784726d18372356cd17a6668b90e3ec');
const fixture=JSON.parse(fixtureBytes);
const sha=x=>createHash('sha256').update(x).digest('hex');
const fixed=new Map(fixture.rows.map(z=>[z.before.record_id,z]));
assert.equal(fixed.size,94);
export function projectPage94Map(input){
 const out=projectPage89Map(input);
 for(const [id,z] of fixed){assert.deepEqual(out.get(id),z.after,id);assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields,id);out.set(id,{...z.before})}
 return out;
}
export function projectPage94Raw(input){
 const raw=projectPage89Raw(input);const text=raw.toString('utf8');
 assert.equal(sha(raw),'9c8f9ef42a36a0e27b8443908a27b97c3e828f782428aa303269cf28ef23eafa');
 let out=text;
 for(const z of fixed.values()){
 const before=z.beforeRaw,after=z.afterRaw;
 assert.equal(out.split(after).length,2);out=out.replace(after,before);
 }
 assert.equal(sha(out),'618b5d0daf9df9bc8d4df7afb0d00a201a5065c607cc24837bfc56bf26ed3d9e');return Buffer.from(out);
}
