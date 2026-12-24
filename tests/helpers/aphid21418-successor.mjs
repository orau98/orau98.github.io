import {projectPrimary12PriorCsv} from './primary12-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/aphid21418-spring-scope-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'52c6a7cd17f243e35c7af1e77887fb93d745f71dd8e3421d0a498f03aa9dc1aa');
export const aphid21418Fixture=JSON.parse(bytes);
export function projectAphid21418PriorCsv(input){
 const raw=projectPrimary12PriorCsv(input),f=aphid21418Fixture;assert.equal(sha(raw),f.after_sha256);let prior=raw;
 for(const z of f.changes){assert.equal(prior.split(z.afterRaw).length,2);prior=prior.replace(z.afterRaw,z.beforeRaw)}
 assert.equal(sha(prior),f.before_sha256);return prior;
}
