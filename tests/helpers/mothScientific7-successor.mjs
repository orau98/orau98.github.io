import {projectAWalkerButlerSc35PriorCsv} from './a-walker-butler-sc35-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/moth-scientific7-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'69d32537d489606ef4ba6246f6e04de10f68260f7adace767d535ecb02f08369');
export const mothScientific7Fixture=JSON.parse(bytes);
export function projectMothScientific7PriorCsv(input){
 const f=mothScientific7Fixture,raw=projectAWalkerButlerSc35PriorCsv(input);
 assert.equal(sha(raw),f.after_sha256);let out=raw;
 for(const z of f.changes){assert.equal(out.split(z.afterRaw).length,2);out=out.replace(z.afterRaw,z.beforeRaw)}
 assert.equal(sha(out),f.before_sha256);return out;
}
