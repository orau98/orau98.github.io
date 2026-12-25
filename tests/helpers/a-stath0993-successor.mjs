import {projectANolaMoore9PriorCsv} from './a-nolamoore9-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/a-stathmopoda0993-syn-original-2026-12-25.json',import.meta.url));assert.equal(sha(bytes),'5035a1bd2219ec073b2d767bbfd0093465ce4c4575a07b8a34a75725823ed1b3');
export const aStathmopoda0993Fixture=JSON.parse(bytes);
export function projectAStath0993PriorCsv(input){const f=aStathmopoda0993Fixture;let raw=Buffer.isBuffer(input)?input.toString('utf8'):input;if(sha(raw)!==f.after_sha256)raw=projectANolaMoore9PriorCsv(raw);assert.equal(sha(raw),f.after_sha256);assert.equal(raw.split(f.afterRaw).length,2);const out=raw.replace(f.afterRaw,f.beforeRaw);assert.equal(sha(out),f.before_sha256);return out}
