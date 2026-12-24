import {projectJhj154PriorCsv} from './jhj154-erratum-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const digest=s=>createHash('sha256').update(s).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/coleo-p232-253-misattribution15-original-2026-12-24.json',import.meta.url));assert.equal(digest(bytes),'f92d36fe7c52a936a3f018c1e3cfb359c96565f12cbf71dcbf6dd8307535f735');
export const coleo15Fixture=JSON.parse(bytes);
const f=coleo15Fixture,plain=({__recordIndex,...r})=>r;
export function projectColeo15PriorCsv(raw){
 raw=projectJhj154PriorCsv(raw);
 assert.equal(digest(raw),f.after_host_csv_sha256);
 const arr=toObjects(parseCsv(raw)).map(plain),m=new Map(arr.map(z=>[z.record_id,z]));
 assert.equal(m.size,arr.length);assert.equal(arr.length,f.after_count);
 const chunks=raw.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 for(const z of f.archived.slice().sort((a,b)=>a.original_line_index-b.original_line_index)){
  assert(!m.has(z.retired.record_id));
  for(const v of [...z.retained_same_taxon_source_rows,...z.retained_adjacent_taxon_source_rows])assert.deepEqual(m.get(v.record_id),v);
  chunks.splice(z.original_line_index,0,z.original_text);
 }
 const prior=chunks.join('');assert.equal(digest(prior),f.before_host_csv_sha256);return prior;
}
