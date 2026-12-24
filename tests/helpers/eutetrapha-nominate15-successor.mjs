import {projectPothyneNominate18PriorCsv} from './pothyne-nominate18-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/eutetrapha-nominate15-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'5a00e3375518cfcdfaffc9d25d32b0dc33fd2745b1f6da98803ed6ef06813669');
export const eutetraphaNominate15Fixture=JSON.parse(bytes);const f=eutetraphaNominate15Fixture;
export function projectEutetraphaNominate15PriorCsv(input){
 let raw=projectPothyneNominate18PriorCsv(input);assert.equal(sha(raw),f.after_sha256);
 const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(rr.length,m.size);assert.equal(rr.length,f.after_count);
 for(const z of f.retained_same_insect_rows)assert.deepEqual(m.get(z.record_id),z,z.record_id);
 for(const z of f.changes){assert.deepEqual(m.get(z.after.record_id),z.after,z.after.record_id);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw)}
 const lines=raw.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 for(const z of f.archive){assert(!m.has(z.before.record_id));assert(!raw.includes(z.beforeRaw));lines.splice(z.original_line_index,0,z.beforeRaw);}
 raw=lines.join('');assert.equal(sha(raw),f.before_sha256);return raw;
}
