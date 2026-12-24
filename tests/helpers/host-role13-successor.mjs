import {projectStdIIIAdjacent12PriorCsv} from './stdIII-adjacent12-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/host-role13-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'54d5d3f9a51070d2b087277a18d9641a141394413440f033a95be5cb1feab305');
export const hostRole13Fixture=JSON.parse(bytes);
const f=hostRole13Fixture;
export function projectHostRole13PriorCsv(input){
 let raw=projectStdIIIAdjacent12PriorCsv(input);assert.equal(sha(raw),f.after_sha256);
 const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(rr.length,m.size);assert.equal(rr.length,f.after_count);
 for(const z of f.retained_same_insect_rows)assert.deepEqual(m.get(z.record_id),z,z.record_id);
 for(const z of f.changes){assert.deepEqual(m.get(z.after.record_id),z.after,z.after.record_id);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw)}
 assert.equal(sha(raw),f.before_sha256);return raw;
}
export function projectHostRole13Row(row){
 if(!row)return row;
 const z=f.changes.find(z=>z.after.record_id===row.record_id);
 if(!z)return row;assert.deepEqual(row,z.after,row.record_id);return z.before;
}
