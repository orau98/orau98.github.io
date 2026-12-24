import {projectStdIVGrape6PriorCsv} from './stdIV-grape6-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/standard-IV-leaf8-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'6d899cc84a2a19b18b5e988876f90eab042ba875d2cd44eb29c157a960d50cfc');
export const stdIVLeaf8Fixture=JSON.parse(bytes);const f=stdIVLeaf8Fixture;
export function projectStdIVLeaf8PriorCsv(input){
 let raw=projectStdIVGrape6PriorCsv(input);assert.equal(sha(raw),f.after_sha256);
 const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(rr.length,m.size);assert.equal(rr.length,f.after_count);
 for(const z of f.retained_same_insect_rows)assert.deepEqual(m.get(z.record_id),z,z.record_id);
 for(const z of f.changes){assert.deepEqual(m.get(z.after.record_id),z.after,z.after.record_id);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw)}
 assert.equal(sha(raw),f.before_sha256);return raw;
}
