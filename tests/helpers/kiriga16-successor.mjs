import {projectColeo15PriorCsv} from './coleo15-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const digest=s=>createHash('sha256').update(s).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/kiriga-p60-62-misattribution16-original-2026-12-24.json',import.meta.url));assert.equal(digest(bytes),'d8fca845944e8c261b3c06b09c79e8576cec03a876ffd7fb9a4307bf851dfb76');
export const kiriga16Fixture=JSON.parse(bytes);
const f=kiriga16Fixture,plain=({__recordIndex,...r})=>r;
export function projectKiriga16PriorCsv(raw){
 raw=projectColeo15PriorCsv(raw);
 assert.equal(digest(raw),f.after_host_csv_sha256);
 const arr=toObjects(parseCsv(raw)).map(plain),m=new Map(arr.map(z=>[z.record_id,z]));
 assert.equal(m.size,arr.length);assert.equal(arr.length,f.after_count);
 let out=raw;
 for(const z of f.changed){
  assert.deepEqual(m.get(z.after.record_id),z.after);
  assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields);
  assert.equal(out.split(z.afterRaw).length,2);out=out.replace(z.afterRaw,z.beforeRaw);
  assert.deepEqual(m.get(z.retained_other_source.record_id),z.retained_other_source);
 }
 const chunks=out.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 for(const z of f.archived.slice().sort((a,b)=>a.original_line_index-b.original_line_index)){
  assert(!m.has(z.retired.record_id));assert.deepEqual(m.get(z.retained.record_id),z.retained);chunks.splice(z.original_line_index,0,z.original_text);
 }
 for(const z of f.retained)assert.deepEqual(m.get(z.row.record_id),z.row);
 const prior=chunks.join('');assert.equal(digest(prior),f.before_host_csv_sha256);return prior;
}
