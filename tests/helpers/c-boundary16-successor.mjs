import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
import {projectCMethodScope21PriorCsv,projectCMethodScope21PriorMap} from './c-methodscope21-successor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z);
const fixture=fs.readFileSync(new URL('../../data/source_audits/c-boundary16-original-2026-12-25.json',import.meta.url),'utf8'),f=JSON.parse(fixture);
assert.equal(sha(fixture),'50e0448fd7f404f49055ffc617ebc554491a439dfde3fe65e4b9aeff3c4f1e04');
export function projectCBoundary16PriorCsv(input){let raw=projectCMethodScope21PriorCsv(input);assert.equal(sha(raw),f.after_sha256);const list=rows(raw),m=new Map(list.map(z=>[z.record_id,z]));assert.equal(list.length,m.size);assert.equal(list.length,f.after_count);for(const z of f.retained)assert.deepEqual(m.get(z.record_id),z);for(const z of f.changes){assert.deepEqual(m.get(z.id),z.after);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw);}assert.equal(sha(raw),f.before_sha256);return raw;}
export const cBoundary16Fixture=f;
export function projectCBoundary16PriorMap(input){const out=projectCMethodScope21PriorMap(input);for(const z of f.retained)assert.deepEqual(out.get(z.record_id),z,z.record_id);for(const z of f.changes){assert.deepEqual(out.get(z.id),z.after,z.id);out.set(z.id,{...z.before})}return out;}
