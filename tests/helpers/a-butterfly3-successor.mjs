import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/a-butterfly3-struct-original-2026-12-25.json',import.meta.url));assert.equal(sha(bytes),'f4b78092f1463a745f8d9c0a2265a57ab01c5ceab0f67ed68c597359b68cb9fd');
export const aButterfly3Fixture=JSON.parse(bytes);
export function projectButterfly3PriorCsv(input){const f=aButterfly3Fixture,raw=Buffer.isBuffer(input)?input.toString('utf8'):input;assert.equal(sha(raw),f.after_sha256);assert.equal(f.changes.length,3);assert.equal(f.added_suffix,f.changes.map(z=>z.afterRaw).join(''));assert(raw.endsWith(f.added_suffix));for(const z of f.changes)assert.equal(raw.split(z.afterRaw).length,2);const out=raw.slice(0,-f.added_suffix.length);assert.equal(sha(out),f.before_sha256);return out}
export function projectButterfly3HistoricalInput(input){const raw=Buffer.isBuffer(input)?input.toString('utf8'):input;return sha(raw)===aButterfly3Fixture.before_sha256?raw:projectButterfly3PriorCsv(raw)}
