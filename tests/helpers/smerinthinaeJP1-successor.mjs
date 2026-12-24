import {projectScolytinaeSafe5PriorCsv} from './scolytinaeSafe5-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/smerinthinae-jp-label1-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'db6cbf2087d2ac2655031f32cf005de396d7c478953a91e8787cbc1720acaac5');
export const smerinthinaeJP1Fixture=JSON.parse(bytes);
export function projectSmerinthinaeJP1PriorCsv(input){
 const f=smerinthinaeJP1Fixture,raw=projectScolytinaeSafe5PriorCsv(input);
 assert.equal(sha(raw),f.after_sha256);let out=raw;
 for(const z of f.changes){assert.equal(out.split(z.afterRaw).length,2);out=out.replace(z.afterRaw,z.beforeRaw)}
 assert.equal(sha(out),f.before_sha256);return out;
}
