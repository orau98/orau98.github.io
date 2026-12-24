import {projectCRelativePointer12PriorCsv,projectCRelativePointer12PriorMap} from './c-relative-pointer12-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/general-note11-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'ddecc042aa390baa5d74f8cb0e2f421dc3b8aca9d2087ae8073bda92818c1fd3');
export const generalNote11Fixture=JSON.parse(bytes);
const f=generalNote11Fixture;
function projectGeneralNote11PinnedMap(input){
 const out=new Map(input);
 for(const z of f.retained_same_insect_rows)assert.deepEqual(out.get(z.record_id),z,z.record_id);
 assert.deepEqual(out.get(f.already_corrected_retained.record_id),f.already_corrected_retained);
 for(const z of f.changes){assert.deepEqual(out.get(z.after.record_id),z.after,z.after.record_id);out.set(z.before.record_id,z.before)}
 assert(!out.has(f.archive.before.record_id));assert.deepEqual(out.get(f.archive.retained.record_id),f.archive.retained);const anchor=f.archive.nextRaw.split(',')[0];assert(out.has(anchor));
 return new Map([...out].flatMap(([k,v])=>k===anchor?[[f.archive.before.record_id,f.archive.before],[k,v]]:[[k,v]]));
}
export function projectGeneralNote11PriorMap(input){return projectGeneralNote11PinnedMap(projectCRelativePointer12PriorMap(input));}
export function projectGeneralNote11PriorCsv(input){
 let raw=projectCRelativePointer12PriorCsv(input);assert.equal(sha(raw),f.after_sha256);
 const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(rr.length,m.size);projectGeneralNote11PinnedMap(m);
 for(const z of f.changes){assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw)}
 assert.equal(raw.split(f.archive.nextRaw).length,2);raw=raw.replace(f.archive.nextRaw,f.archive.beforeRaw+f.archive.nextRaw);
 assert.equal(sha(raw),f.before_sha256);return raw;
}
export function projectGeneralNote11PriorRow(row){
 if(!row)return row;
 const z=f.changes.find(z=>z.after.record_id===row.record_id);if(!z)return row;
 assert.deepEqual(row,z.after,row.record_id);return z.before;
}
