import {projectSmerinthinaeJP1PriorCsv} from './smerinthinaeJP1-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/non-crambidae-provisional-rank4-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'a607b5caf244a84dd06ffc44cc2636daeffc16cbd67b00d414246978593d8e17');
export const nonCrambidae4Fixture=JSON.parse(bytes);
export function projectNonCrambidae4PriorCsv(input){
 const f=nonCrambidae4Fixture,raw=projectSmerinthinaeJP1PriorCsv(input);
 assert.equal(sha(raw),f.after_sha256);let out=raw;
 for(const z of f.changes){assert.equal(out.split(z.afterRaw).length,2);out=out.replace(z.afterRaw,z.beforeRaw)}
 assert.equal(sha(out),f.before_sha256);return out;
}
