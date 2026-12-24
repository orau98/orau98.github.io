import {projectCNegativeScope8PriorCsv,projectCNegativeScope8PriorMap} from './c-negative-scope8-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z);
const fixture=fs.readFileSync(new URL('../../data/source_audits/c-relative-pointer12-original-2026-12-24.json',import.meta.url),'utf8'),f=JSON.parse(fixture);
assert.equal(sha(fixture),'674a7768a6f3573fa4e13921f2d490db5f615e763362e06b9f611b7dbe994743');
export function projectCRelativePointer12PriorCsv(input){let raw=projectCNegativeScope8PriorCsv(input);assert.equal(sha(raw),f.after_sha256);const list=rows(raw),m=new Map(list.map(z=>[z.record_id,z]));assert.equal(list.length,m.size);assert.equal(list.length,f.after_count);for(const z of f.retained)assert.deepEqual(m.get(z.record_id),z);for(const z of f.changes){assert.deepEqual(m.get(z.id),z.after);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw);}assert.equal(sha(raw),f.before_sha256);return raw;}
export const cRelativePointer12Fixture=f;
export function projectCRelativePointer12PriorMap(input){const out=projectCNegativeScope8PriorMap(input);for(const z of f.retained)assert.deepEqual(out.get(z.record_id),z,z.record_id);for(const z of f.changes){assert.deepEqual(out.get(z.id),z.after,z.id);out.set(z.id,{...z.before})}return out;}
