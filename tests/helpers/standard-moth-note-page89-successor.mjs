import {projectCScope34PriorMap,projectCScope34PriorRaw} from './cscope34-current-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const fixtureBytes=fs.readFileSync(new URL('../../data/source_audits/standard-moth-note-page89-original-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(fixtureBytes).digest('hex'),'4d610fe7bc7c3902a2de23a490a2b0840d05996a36e314c5f8fb7e3d1921dab7');
const fixture=JSON.parse(fixtureBytes);
const sha=x=>createHash('sha256').update(x).digest('hex');
const fixed=new Map(fixture.rows.map(z=>[z.before.record_id,z]));
assert.equal(fixed.size,89);
export function projectPage89Map(input){
 const out=projectCScope34PriorMap(input);
 for(const [id,z] of fixed){assert.deepEqual(out.get(id),z.after,id);assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields,id);out.set(id,{...z.before})}
 return out;
}
export function projectPage89Raw(input){
 const raw=projectCScope34PriorRaw(input);const text=raw.toString('utf8');
 assert.equal(sha(raw),'7e56da6c74f1a7d2ebc13fa702e42af0cee0a9ff8735bdbbe6f3ee0bbb32560d');
 let out=text;
 for(const z of fixed.values()){
 const before=z.beforeRaw,after=z.afterRaw;
 assert.equal(out.split(after).length,2);out=out.replace(after,before);
 }
 assert.equal(sha(out),'9c8f9ef42a36a0e27b8443908a27b97c3e828f782428aa303269cf28ef23eafa');return Buffer.from(out);
}
