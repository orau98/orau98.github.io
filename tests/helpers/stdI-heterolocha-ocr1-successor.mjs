import {projectStdIThetidia1PriorCsv} from './stdI-thetidia1-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/standard-I-heterolocha-ocr1-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'07ae05e9c9e1e9c9606644fc1923c6184db2a3466761b6e7d8a699fec5fa9ce6');
export const stdIHeterolochaOcr1Fixture=JSON.parse(bytes);const f=stdIHeterolochaOcr1Fixture;
export function projectStdIHeterolochaOcr1PriorCsv(input){
 let raw=projectStdIThetidia1PriorCsv(input);assert.equal(sha(raw),f.after_sha256);
 const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(rr.length,m.size);assert.equal(rr.length,f.after_count);
 for(const z of f.retained_same_insect_rows)assert.deepEqual(m.get(z.record_id),z,z.record_id);
 for(const z of f.changes){assert.deepEqual(m.get(z.after.record_id),z.after,z.after.record_id);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw)}
 assert.equal(sha(raw),f.before_sha256);return raw;
}
