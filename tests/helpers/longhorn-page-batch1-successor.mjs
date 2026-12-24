import {projectLonghornPage2Map,projectLonghornPage2Raw} from './longhorn-page-batch2-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const fixture=JSON.parse(fs.readFileSync(new URL('../../data/source_audits/longhorn-page-batch1-original-2026-12-24.json',import.meta.url)));
const sha=x=>createHash('sha256').update(x).digest('hex');
const fixed=new Map(fixture.rows.map(z=>[z.before.record_id,z]));
assert.equal(fixed.size,108);
export function projectLonghornPage1Map(input){
 const out=projectLonghornPage2Map(input);
 for(const [id,z] of fixed){assert.deepEqual(out.get(id),z.after,id);assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields,id);out.set(id,{...z.before})}
 return out;
}
export function projectLonghornPage1Raw(input){
 const raw=projectLonghornPage2Raw(input);const text=raw.toString('utf8');
 assert.equal(sha(raw),'7caee0bf3d02c836425e620b902d757820573a33b67a548986c31cf77129b316');
 let out=text;
 for(const z of fixed.values()){
 const before=z.beforeRaw,after=z.afterRaw;
 assert.equal(out.split(after).length,2);out=out.replace(after,before);
 }
 assert.equal(sha(out),'243040b642d1a27620078dac1141398c34c57d5b9c07a4d1cb31c7cbab640025');return Buffer.from(out);
}
