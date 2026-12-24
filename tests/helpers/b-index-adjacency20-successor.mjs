import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
import {projectJhj154Rubus1PriorCsv} from './jhj154-rubus1-successor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/b-index-adjacency20-add19-original-2026-12-25.json',import.meta.url));assert.equal(sha(bytes),'3975c407bd5262ab103e68ca8c0d4faf6356d211339e940ca79e8891ec6d75fa');
export const bIndexAdjacency20Fixture=JSON.parse(bytes);const f=bIndexAdjacency20Fixture;
export function projectBIndexAdjacency20PriorCsv(input){
 let raw=projectJhj154Rubus1PriorCsv(input);assert.equal(sha(raw),f.after_sha256);
 const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(rr.length,m.size);assert.equal(rr.length,f.after_count);
 for(const z of [...f.retained_same_insect_rows,...f.protected_positive_rows])assert.deepEqual(m.get(z.record_id),z,z.record_id);
 for(const z of f.additions){assert.deepEqual(m.get(z.after.record_id),z.after,z.after.record_id);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,'');}
 const lines=raw.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 for(const z of f.archive){assert(!m.has(z.before.record_id));assert(!raw.includes(z.beforeRaw));lines.splice(z.original_line_index,0,z.beforeRaw);}
 raw=lines.join('');assert.equal(sha(raw),f.before_sha256);return raw;
}
