import {projectCSourceScope2PriorCsv,projectCSourceScope2PriorMap} from './c-sourcescope2-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z);
const fixture=fs.readFileSync(new URL('../../data/source_audits/c-sourcescope24-original-2026-12-25.json',import.meta.url),'utf8'),f=JSON.parse(fixture);
assert.equal(sha(fixture),'558102fa0d10b5ef1e6d0d3d32bd30f18ece3fa634a6b277240d9a8f798ddc3a');
export function projectCSourceScope24PriorCsv(input){let raw=projectCSourceScope2PriorCsv(input);assert.equal(sha(raw),f.after_sha256);const list=rows(raw),m=new Map(list.map(z=>[z.record_id,z]));assert.equal(list.length,m.size);assert.equal(list.length,f.after_count);for(const z of f.retained)assert.deepEqual(m.get(z.record_id),z);for(const z of f.changes){assert.deepEqual(m.get(z.id),z.after);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw);}assert.equal(sha(raw),f.before_sha256);return raw;}
export const cSourceScope24Fixture=f;
export function projectCSourceScope24PriorMap(input){const out=projectCSourceScope2PriorMap(input);for(const z of f.retained)assert.deepEqual(out.get(z.record_id),z,z.record_id);for(const z of f.changes){assert.deepEqual(out.get(z.id),z.after,z.id);out.set(z.id,{...z.before})}return out;}
