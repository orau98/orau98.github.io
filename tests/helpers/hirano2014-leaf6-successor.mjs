import {projectNothomizaTara4PriorCsv} from './nothomiza-tara4-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/hirano2014-leaf6-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'8bca7a0d1cb2cb327dc4207555fc4cf37290860b56a2a05ecfa8ca6be09fab06');
export const hirano2014Leaf6Fixture=JSON.parse(bytes);const f=hirano2014Leaf6Fixture;
export function projectHirano2014Leaf6PriorCsv(input){
 let raw=projectNothomizaTara4PriorCsv(input);assert.equal(sha(raw),f.after_sha256);
 const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(rr.length,m.size);assert.equal(rr.length,f.after_count);
 for(const z of f.retained_same_insect_rows)assert.deepEqual(m.get(z.record_id),z,z.record_id);
 for(const z of f.changes){assert.deepEqual(m.get(z.after.record_id),z.after,z.after.record_id);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw)}
 assert.equal(sha(raw),f.before_sha256);return raw;
}

const byId=new Map(f.changes.map(z=>[z.after.record_id,z]));
export function projectHirano2014Leaf6Row(row){const z=byId.get(row.record_id);if(!z)return row;assert.deepEqual(row,z.after,row.record_id);return z.before;}
