import {projectCNovelty3PriorCsv,projectCNovelty3PriorMap} from './c-novelty3-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z);
const fixture=fs.readFileSync(new URL('../../data/source_audits/c-negative-scope8-original-2026-12-25.json',import.meta.url),'utf8'),f=JSON.parse(fixture);
assert.equal(sha(fixture),'bef3a1f4e76ce2649ac6c91b20ce03a5c3d8afa0f646ee31dfe127bb82e94e5a');
export function projectCNegativeScope8PriorCsv(input){let raw=projectCNovelty3PriorCsv(input);assert.equal(sha(raw),f.after_sha256);const list=rows(raw),m=new Map(list.map(z=>[z.record_id,z]));assert.equal(list.length,m.size);assert.equal(list.length,f.after_count);for(const z of f.retained)assert.deepEqual(m.get(z.record_id),z);for(const z of f.changes){assert.deepEqual(m.get(z.id),z.after);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw);}assert.equal(sha(raw),f.before_sha256);return raw;}
export const cNegativeScope8Fixture=f;
export function projectCNegativeScope8PriorMap(input){const out=projectCNovelty3PriorMap(input);for(const z of f.retained)assert.deepEqual(out.get(z.record_id),z,z.record_id);for(const z of f.changes){assert.deepEqual(out.get(z.id),z.after,z.id);out.set(z.id,{...z.before})}return out;}
