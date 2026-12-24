import {projectStdIIBamboo13PriorCsv} from './stdII-bamboo13-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/sugi1987-leaf4-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'fa62a05acd2acf1112800618892c8c27412ed2acb8a43bd338e4979c14c0e869');
export const sugiLeaf4Fixture=JSON.parse(bytes);const f=sugiLeaf4Fixture;
export function projectSugiLeaf4PriorCsv(input){
 let raw=projectStdIIBamboo13PriorCsv(input);assert.equal(sha(raw),f.after_sha256);
 const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(rr.length,m.size);assert.equal(rr.length,f.after_count);
 for(const z of f.retained_same_insect_rows)assert.deepEqual(m.get(z.record_id),z,z.record_id);
 for(const z of f.changes){assert.deepEqual(m.get(z.after.record_id),z.after,z.after.record_id);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw)}
 assert.equal(sha(raw),f.before_sha256);return raw;
}
