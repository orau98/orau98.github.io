import {projectStdIIIAcrolepiid8PriorCsv} from './stdIII-acrolepiid8-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/standard-III-murosaki9-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'ab5330fcd689c253669dbdd3471d5ddcc672aa38e2792619d7d533278db324ca');
export const stdIIIMurosaki9Fixture=JSON.parse(bytes);const f=stdIIIMurosaki9Fixture;
export function projectStdIIIMurosaki9PriorCsv(input){
 let raw=projectStdIIIAcrolepiid8PriorCsv(input);assert.equal(sha(raw),f.after_sha256);
 const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(rr.length,m.size);assert.equal(rr.length,f.after_count);
 for(const z of f.retained_same_insect_rows)assert.deepEqual(m.get(z.record_id),z,z.record_id);
 for(const z of f.changes){assert.deepEqual(m.get(z.after.record_id),z.after,z.after.record_id);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw)}
 assert.equal(sha(raw),f.before_sha256);return raw;
}
