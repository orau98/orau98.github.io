import {projectStdIVHostAdd4PriorCsv} from './stdIV-host-add4-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/standard-IV-leaf14-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'caa21f41abc0b202d6ddfa209d9b37a1c48e1d7e57188a656c84b2a1630615ce');
export const stdIVLeaf14Fixture=JSON.parse(bytes);const f=stdIVLeaf14Fixture;
export function projectStdIVLeaf14PriorCsv(input){
 let raw=projectStdIVHostAdd4PriorCsv(input);assert.equal(sha(raw),f.after_sha256);
 const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(rr.length,m.size);assert.equal(rr.length,f.after_count);
 for(const z of f.retained_same_insect_rows)assert.deepEqual(m.get(z.record_id),z,z.record_id);
 for(const z of f.changes){assert.deepEqual(m.get(z.after.record_id),z.after,z.after.record_id);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw)}
 assert.equal(sha(raw),f.before_sha256);return raw;
}
