import {projectHostRole13PriorCsv} from './host-role13-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/butterfly-plant-identity6-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'321dc93baaab6d3bd88a70cad09b00f1831e53b5eb7c7d3c406bc0565e56d820');
export const butterflyPlant6Fixture=JSON.parse(bytes);
export function projectButterflyPlant6PriorCsv(input){
 let raw=projectHostRole13PriorCsv(input);const f=butterflyPlant6Fixture;assert.equal(sha(raw),f.after_sha256);
 const arr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(arr.map(z=>[z.record_id,z]));assert.equal(arr.length,m.size);assert.equal(arr.length,f.after_count);
 for(const z of f.retained_same_plant_rows)assert.deepEqual(m.get(z.record_id),z);
 for(const z of f.changed){assert.deepEqual(m.get(z.after.record_id),z.after);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw)}
 const chunks=raw.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 for(const z of f.archived){assert(!m.has(z.retired.record_id));assert.deepEqual(m.get(z.retained.record_id),z.retained);chunks.splice(z.original_line_index,0,z.original_text)}
 const prior=chunks.join('');assert.equal(sha(prior),f.before_sha256);return prior;
}
