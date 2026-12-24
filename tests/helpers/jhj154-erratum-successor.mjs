import {projectOku1075PriorCsv} from './baldizzone-oku1990-1075-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const digest=s=>createHash('sha256').update(s).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/jhj154-author-erratum-2026-12-24.json',import.meta.url));assert.equal(digest(bytes),'bfda53e5392c23a4304539be09b176c0a28088990756623fc7266b0b3fa6e5cf');
export const jhj154Fixture=JSON.parse(bytes);
const f=jhj154Fixture,plain=({__recordIndex,...r})=>r;
export function projectJhj154PriorCsv(raw){
 raw=projectOku1075PriorCsv(raw);
 assert.equal(digest(raw),f.after_host_csv_sha256);
 const arr=toObjects(parseCsv(raw)).map(plain),m=new Map(arr.map(z=>[z.record_id,z]));
 assert.equal(m.size,arr.length);assert.equal(arr.length,f.after_count);
 let out=raw;
 for(const z of f.changed){
  assert.deepEqual(m.get(z.after.record_id),z.after);
  assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields);
  assert.equal(out.split(z.afterRaw).length,2);out=out.replace(z.afterRaw,z.beforeRaw);
 }
 const chunks=out.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 for(const z of f.archived){assert(!m.has(z.retired.record_id));assert(m.has(z.successor_id));chunks.splice(z.original_line_index,0,z.original_text);}
 for(const z of f.retained)assert.deepEqual(m.get(z.record_id),z);
 const prior=chunks.join('');assert.equal(digest(prior),f.before_host_csv_sha256);return prior;
}
