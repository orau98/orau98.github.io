import {projectStdIIHowquaRole11PriorCsv} from './stdII-howqua-role11-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/standard-II-howqua12-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'ce45e9d46a8fa4c2b95750208997537400816c199126797559ada29ad9994578');
export const stdIIHowqua12Fixture=JSON.parse(bytes);const f=stdIIHowqua12Fixture;
export function projectStdIIHowqua12PriorCsv(input){
 let raw=projectStdIIHowquaRole11PriorCsv(input);assert.equal(sha(raw),f.after_sha256);
 const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(rr.length,m.size);assert.equal(rr.length,f.after_count);
 const chunks=raw.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 for(const z of f.candidates){
  assert(!m.has(z.before.record_id));for(const k of z.retained)assert.deepEqual(m.get(k.record_id),k,k.record_id);
  chunks.splice(z.original_line_index,0,z.original_text);
 }
 for(const z of f.retained_target_records)assert.deepEqual(m.get(z.record_id),z,z.record_id);for(const id of f.prior_pr176.absent_ids)assert(!m.has(id));
 raw=chunks.join('');assert.equal(sha(raw),f.before_sha256);return raw;
}
