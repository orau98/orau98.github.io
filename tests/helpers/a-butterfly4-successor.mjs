import {projectButterfly3HistoricalInput} from './a-butterfly3-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/a-butterfly4-struct-original-2026-12-25.json',import.meta.url));assert.equal(sha(bytes),'4ca340c5e367db8ce552cd762faf6e1a3c3f319fc5ad0a26bec7680b3a94a4ee');
export const aButterfly4Fixture=JSON.parse(bytes);
export function projectButterfly4PriorCsv(input){const f=aButterfly4Fixture,raw=projectButterfly3HistoricalInput(input);assert.equal(sha(raw),f.after_sha256);assert.equal(f.changes.length,4);assert.equal(f.added_suffix,f.changes.map(z=>z.afterRaw).join(''));assert(raw.endsWith(f.added_suffix));for(const z of f.changes)assert.equal(raw.split(z.afterRaw).length,2);const out=raw.slice(0,-f.added_suffix.length);assert.equal(sha(out),f.before_sha256);return out}
export function projectButterfly4HistoricalInput(input){const raw=Buffer.isBuffer(input)?input.toString('utf8'):input;return sha(raw)===aButterfly4Fixture.before_sha256?raw:projectButterfly4PriorCsv(raw)}
