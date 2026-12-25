import {projectAStath0993PriorCsv} from './a-stath0993-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/a-risoba4977-original-2026-12-25.json',import.meta.url));assert.equal(sha(bytes),'cdcd4c2a303d9e494db7027f6843ddce29af75b08d8a57e6ee1f30f492f13ee1');
export const aRisoba4977Fixture=JSON.parse(bytes);
export function projectARisoba4977PriorCsv(input){
 const f=aRisoba4977Fixture;let raw=Buffer.isBuffer(input)?input.toString('utf8'):input;if(sha(raw)!==f.after_sha256)raw=projectAStath0993PriorCsv(raw);assert.equal(sha(raw),f.after_sha256);assert.equal(raw.split(f.afterRaw).length,2);const out=raw.replace(f.afterRaw,f.beforeRaw);assert.equal(sha(out),f.before_sha256);return out;
}
export const projectARisoba4977ProtectedCsv=(p,raw)=>p.endsWith('/insects.csv')?projectARisoba4977PriorCsv(raw):raw;
