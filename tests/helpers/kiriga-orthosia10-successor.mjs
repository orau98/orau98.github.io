import {projectSugiSaurisPriorHostCsv} from './sugi-sauris5-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/kiriga-orthosia-adjacent10-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'908b6cb407be6790ff3d126da1bdae349c9503d0eac4f156fcfbc05f3396229e');
export const kirigaOrthosia10Fixture=JSON.parse(bytes);
export function projectKirigaOrthosia10PriorCsv(input){
 const raw=projectSugiSaurisPriorHostCsv(input),f=kirigaOrthosia10Fixture;assert.equal(sha(raw),f.after_host_csv_sha256);
 const arr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(arr.map(z=>[z.record_id,z]));assert.equal(arr.length,m.size);assert.equal(arr.length,f.after_count);
 const chunks=raw.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 for(const z of f.archived){
  assert(!m.has(z.retired.record_id));assert(m.has(z.successor_id));
  chunks.splice(z.original_line_index,0,z.original_text);
 }
 for(const z of f.retained_target_records)assert.deepEqual(m.get(z.record_id),z);
 const prior=chunks.join('');assert.equal(sha(prior),f.before_host_csv_sha256);return prior;
}
