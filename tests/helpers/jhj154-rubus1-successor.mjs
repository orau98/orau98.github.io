import {projectBButterfly12PriorCsv} from './b-butterfly12-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/jhj154-rubus1-original-2026-12-25.json',import.meta.url));assert.equal(sha(bytes),'a177865afbe737e9eaa1c2b123e87575694cd41d06805a42ea9bd98f2115cef2');
export const jhj154Rubus1Fixture=JSON.parse(bytes);const f=jhj154Rubus1Fixture;
export function projectJhj154Rubus1PriorCsv(input){
 let raw=projectBButterfly12PriorCsv(input);assert.equal(sha(raw),f.after_sha256);
 const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(rr.length,m.size);assert.equal(rr.length,f.after_count);
 for(const z of f.retained_same_insect_rows)assert.deepEqual(m.get(z.record_id),z,z.record_id);
 assert(!m.has('hostplant-905981'));assert.deepEqual(m.get('hostplant-913308'),f.protected_current_successor);
 for(const z of f.changes){assert.deepEqual(m.get(z.after.record_id),z.after,z.after.record_id);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw);}
 assert.equal(sha(raw),f.before_sha256);return raw;
}
// Exact historical source-citation projection, never writes live data.
export function projectJhj154Rubus1PriorRows(rows){
 const z=f.changes[0],matches=rows.filter(r=>r.record_id===z.after.record_id);assert.equal(matches.length,1);assert.deepEqual(matches[0],z.after);
 return rows.map(r=>r.record_id===z.after.record_id?z.before:r);
}
