import {projectMothScientific7PriorCsv} from './mothScientific7-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/scolytinae-safe5-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'1b2c68670b0277d57762d8092f732bfb44964eae41c21c2aaef5bd23429ca31e');
export const scolytinaeSafe5Fixture=JSON.parse(bytes);
export function projectScolytinaeSafe5PriorCsv(input){
 const f=scolytinaeSafe5Fixture,raw=projectMothScientific7PriorCsv(input);
 assert.equal(sha(raw),f.after_sha256);let out=raw;
 for(const z of f.changes){assert.equal(out.split(z.afterRaw).length,2);out=out.replace(z.afterRaw,z.beforeRaw)}
 assert.equal(sha(out),f.before_sha256);return out;
}
