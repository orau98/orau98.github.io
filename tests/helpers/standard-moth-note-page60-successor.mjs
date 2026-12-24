import {projectPage140Map,projectPage140Raw} from './standard-moth-note-page140-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const fixtureBytes=fs.readFileSync(new URL('../../data/source_audits/standard-moth-note-page60-original-2026-12-24.json',import.meta.url));
assert.equal(createHash('sha256').update(fixtureBytes).digest('hex'),'b8d5580a936f04291cad076e965b2dd3183294d4f3632072d9246bee86178ea3');
const fixture=JSON.parse(fixtureBytes);
const sha=x=>createHash('sha256').update(x).digest('hex');
const fixed=new Map(fixture.rows.map(z=>[z.before.record_id,z]));
assert.equal(fixed.size,60);
export function projectPage60Map(input){
 const out=projectPage140Map(input);
 for(const [id,z] of fixed){assert.deepEqual(out.get(id),z.after,id);assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields,id);out.set(id,{...z.before})}
 return out;
}
export function projectPage60Raw(input){
 const raw=projectPage140Raw(input);const text=raw.toString('utf8');
 assert.equal(sha(raw),'85fc0ab081c193dd53f1b3bab53478ed314a38659acd99aedc900c03754926e2');
 let out=text;
 for(const z of fixed.values()){
 const before=Object.values(z.before).join(',')+'\r\n',after=Object.values(z.after).join(',')+'\r\n';
 assert.equal(out.split(after).length,2);out=out.replace(after,before);
 }
 assert.equal(sha(out),'6061bb0fbccf45ac2e3916fd7cd63a117818ae17ba5fc6fb45353c555f7eb1a5');return Buffer.from(out);
}
