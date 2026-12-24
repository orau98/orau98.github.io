import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
import {projectCSourceScope24PriorCsv,projectCSourceScope24PriorMap} from './c-sourcescope24-successor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z);
const fixture=fs.readFileSync(new URL('../../data/source_audits/c-methodscope21-original-2026-12-25.json',import.meta.url),'utf8'),f=JSON.parse(fixture);
assert.equal(sha(fixture),'7f0e4d13ae3c20a5a4daef718185edebe0804a1b2ba2c7a4e709b47a17276370');
export function projectCMethodScope21PriorCsv(input){let raw=projectCSourceScope24PriorCsv(input);assert.equal(sha(raw),f.after_sha256);const list=rows(raw),m=new Map(list.map(z=>[z.record_id,z]));assert.equal(list.length,m.size);assert.equal(list.length,f.after_count);for(const z of f.retained)assert.deepEqual(m.get(z.record_id),z);for(const z of f.changes){assert.deepEqual(m.get(z.id),z.after);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw);}assert.equal(sha(raw),f.before_sha256);return raw;}
export const cMethodScope21Fixture=f;
export function projectCMethodScope21PriorMap(input){const out=projectCSourceScope24PriorMap(input);for(const z of f.retained)assert.deepEqual(out.get(z.record_id),z,z.record_id);for(const z of f.changes){assert.deepEqual(out.get(z.id),z.after,z.id);out.set(z.id,{...z.before})}return out;}
