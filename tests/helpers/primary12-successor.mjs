import {projectKirigaOrthosia10PriorCsv} from './kiriga-orthosia10-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/primary12-host-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'30d236de1eed075bcd4ba194e17633a72d20e0a03377cb124c1bf931d5db1f20');
export const primary12Fixture=JSON.parse(bytes);
export function projectPrimary12PriorCsv(input){
 const raw=projectKirigaOrthosia10PriorCsv(input),f=primary12Fixture;assert.equal(sha(raw),f.after_sha256);let prior=raw;
 for(const z of f.inserted){assert.equal(prior.split(z.raw).length,2);prior=prior.replace(z.raw,'')}
 assert.equal(sha(prior),f.before_sha256);return prior;
}
