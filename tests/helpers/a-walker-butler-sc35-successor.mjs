import {projectASc32PriorCsv} from './a-sc32-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/a-walker-butler-sc35-original-2026-12-25.json',import.meta.url));assert.equal(sha(bytes),'f6d56801b371933810700e1b9ef711d638ee051932c9d28d4dd019e750f00816');
export const aWalkerButlerSc35Fixture=JSON.parse(bytes);
export function projectAWalkerButlerSc35PriorCsv(input){
 const f=aWalkerButlerSc35Fixture,raw=projectASc32PriorCsv(input);
 assert.equal(sha(raw),f.after_sha256);let out=raw;
 for(const z of f.changes){assert.equal(out.split(z.afterRaw).length,2);out=out.replace(z.afterRaw,z.beforeRaw)}
 assert.equal(sha(out),f.before_sha256);return out;
}
