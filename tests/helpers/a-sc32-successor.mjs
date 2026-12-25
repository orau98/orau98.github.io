import {projectAStruct4PriorCsv} from './a-struct4-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/a-sc32-original-2026-12-25.json',import.meta.url));assert.equal(sha(bytes),'6d8a1903c5d74192c235377713494c11e79d25247f9e32e4bfa471d0e7b7782f');
export const aSc32Fixture=JSON.parse(bytes);
export function projectASc32PriorCsv(input){
 const f=aSc32Fixture,raw=projectAStruct4PriorCsv(input);
 assert.equal(sha(raw),f.after_sha256);let out=raw;
 for(const z of f.changes){assert.equal(out.split(z.afterRaw).length,2);out=out.replace(z.afterRaw,z.beforeRaw)}
 assert.equal(sha(out),f.before_sha256);return out;
}
