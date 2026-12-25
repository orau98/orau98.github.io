import {projectManoTeradaPriorNoteCsv,projectManoTeradaPriorNoteMap} from './mano-terada2013-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z);
const fixture=fs.readFileSync(new URL('../../data/source_audits/c-scope32-original-2026-12-25.json',import.meta.url),'utf8');
assert.equal(sha(fixture),'d35ef256be7cdccd89bd291b52e56e51534e86fb7a3370d571f8f126db0a352b');
export const cScope32Fixture=JSON.parse(fixture);const f=cScope32Fixture;
export function projectCScope32PriorCsv(input){let raw=projectManoTeradaPriorNoteCsv(input);assert.equal(sha(raw),f.after_sha256);const list=rows(raw),m=new Map(list.map(z=>[z.record_id,z]));assert.equal(list.length,m.size);assert.equal(list.length,f.after_count);for(const z of f.retained)assert.deepEqual(m.get(z.record_id),z);for(const z of f.changes){assert.deepEqual(m.get(z.id),z.after);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,z.beforeRaw);}assert.equal(sha(raw),f.before_sha256);return raw;}
export function projectCScope32PriorMap(input){const out=projectManoTeradaPriorNoteMap(input);for(const z of f.retained)assert.deepEqual(out.get(z.record_id),z,z.record_id);for(const z of f.changes){assert.deepEqual(out.get(z.id),z.after,z.id);out.set(z.id,{...z.before})}return out;}
