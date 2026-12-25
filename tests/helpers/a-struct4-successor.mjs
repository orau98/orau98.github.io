import {projectARisoba4977PriorCsv} from './a-risoba4977-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/a-struct4-original-2026-12-25.json',import.meta.url));assert.equal(sha(bytes),'098d2c71ce2061c6aca4ab395a88d2ca48989099875b0fc0a082735ed10df97e');
export const aStruct4Fixture=JSON.parse(bytes);
export function projectAStruct4PriorCsv(input){
 const f=aStruct4Fixture;let raw=Buffer.isBuffer(input)?input.toString('utf8'):input;if(sha(raw)!==f.after_sha256)raw=projectARisoba4977PriorCsv(raw);
 assert.equal(sha(raw),f.after_sha256);let out=raw;
 for(const z of f.changes){assert.equal(out.split(z.afterRaw).length,2);out=out.replace(z.afterRaw,z.beforeRaw)}
 assert.equal(sha(out),f.before_sha256);return out;
}
