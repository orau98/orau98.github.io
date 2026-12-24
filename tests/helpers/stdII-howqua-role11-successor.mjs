import {projectStdIOcr5PriorCsv} from './stdI-ocr5-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/standard-II-howqua-role11-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'019e0f3b0e56f0e7b120ea5b300fb59377bb1b9550eb635cffd54df92d49d2a6');
export const stdIIHowquaRole11Fixture=JSON.parse(bytes);const f=stdIIHowquaRole11Fixture;
export function projectStdIIHowquaRole11PriorCsv(input){
 let raw=projectStdIOcr5PriorCsv(input);assert.equal(sha(raw),f.after_sha256);
 const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(rr.length,m.size);assert.equal(rr.length,f.after_count);
 for(const z of f.retained_same_insect_rows)assert.deepEqual(m.get(z.record_id),z,z.record_id);
 for(const z of f.changes){assert.deepEqual(m.get(z.after.record_id),z.after,z.after.record_id);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw)}
 assert.equal(sha(raw),f.before_sha256);return raw;
}
