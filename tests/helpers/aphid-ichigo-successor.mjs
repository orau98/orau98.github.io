import {projectChuho156PriorCsv} from './chuho156-h685-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const digest=s=>createHash('sha256').update(s).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/aphid-ichigo-adjacent-source-original-2026-12-24.json',import.meta.url));assert.equal(digest(bytes),'97e9559a28feda9c9d90ffccd12e766e14c90f4b1fad7d9159f34b2f772aa20b');
export const aphidIchigoFixture=JSON.parse(bytes);
const f=aphidIchigoFixture,plain=({__recordIndex,...r})=>r;
export function projectAphidIchigoPriorCsv(raw){
 raw=projectChuho156PriorCsv(raw);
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

// Exact row-level predecessor for the historical citation ledgers' mutation tests.
export function projectJhj154MyricaPriorRows(rows,{restoreArchive=true}={}){
 const by=new Map(rows.map(z=>[z.record_id,z]));assert.equal(by.size,rows.length);
 const c=f.changed[0],a=f.archived[0];
 assert.deepEqual(by.get(c.after.record_id),c.after);assert(!by.has(a.retired.record_id));
 let out=rows.map(z=>z.record_id===c.after.record_id?c.before:z);
 if(restoreArchive)out=[...out,a.retired];return out;
}
