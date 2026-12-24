import {projectGeneralNote11PriorMap,projectGeneralNote11PriorCsv} from './general-note11-successor.mjs';
import {projectButterflyPlant6PriorCsv} from './butterfly-plant6-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/sugi-negative-sauris4-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'f835c93f150498c2f321106749f97c80bfec360ba0eac0f4fb5979e684a95100');
export const sugiSauris5Fixture=JSON.parse(bytes);
const f=sugiSauris5Fixture;
export function projectSugiSaurisPriorHostCsv(input){
 let raw=projectButterflyPlant6PriorCsv(input);const h=f.hostplants;assert.equal(sha(raw),h.after_sha256);
 const arr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(arr.map(z=>[z.record_id,z]));assert.equal(arr.length,m.size);assert.equal(arr.length,h.after_count);
 for(const z of h.retained_monochamus.concat(h.retained_sauris))assert.deepEqual(m.get(z.record_id),z);
 for(const z of h.changes){assert.deepEqual(m.get(z.after.record_id),z.after);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw);}
 const chunks=raw.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 for(const z of h.archived){assert(!m.has(z.before.record_id));chunks.splice(z.original_line_index,0,z.original_text);}
 const prior=chunks.join('');assert.equal(sha(prior),h.before_sha256);return prior;
}
export function projectSugiSaurisPriorNotesCsv(input){
 let raw=projectGeneralNote11PriorCsv(input);const n=f.general_notes;assert.equal(sha(raw),n.after_sha256);
 for(const z of n.inserted){assert.equal(raw.split(z.raw).length,2);raw=raw.replace(z.raw,'')}
 assert.equal(sha(raw),n.before_sha256);return raw;
}
export function projectSugiSaurisPriorNotesMap(input){
 const out=projectGeneralNote11PriorMap(input);for(const z of f.general_notes.inserted){assert.deepEqual(out.get(z.record.record_id),z.record);out.delete(z.record.record_id);}return out;
}
export function projectSaurisRow(row){
 const z=f.hostplants.changes.find(z=>z.after.record_id===row.record_id);if(!z)return row;assert.deepEqual(row,z.after);return z.before;
}
