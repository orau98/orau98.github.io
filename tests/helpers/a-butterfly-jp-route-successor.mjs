import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/a-butterfly-jp-route-owner-2026-12-25.json',import.meta.url));assert.equal(sha(bytes),'5379f927318f00c0994dc70bb85c10d8d37012a1ceb399c74a75fc5cd20d2f7e');
export const butterflyJPRouteFixture=JSON.parse(bytes);
export function projectButterflyJPRoutePrior(input){const f=butterflyJPRouteFixture,raw=Buffer.isBuffer(input)?input.toString('utf8'):input;assert.equal(sha(raw),f.route_after_sha256);assert.equal(raw.split(f.route_after).length,2);const out=raw.replace(f.route_after,f.route_before);assert.equal(sha(out),f.route_before_sha256);return out}
export function projectButterflyJPRouteHistorical(input){const raw=Buffer.isBuffer(input)?input.toString('utf8'):input;return sha(raw)===butterflyJPRouteFixture.route_before_sha256?raw:projectButterflyJPRoutePrior(raw)}
