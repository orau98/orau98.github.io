import {projectButterflyJPRouteHistorical} from './a-butterfly-jp-route-successor.mjs';
import {projectButterfly4HistoricalInput} from './a-butterfly4-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/a-nolamoore9-sc-original-2026-12-25.json',import.meta.url));assert.equal(sha(bytes),'f0a43499307fc4301efe0f1477c5572459acb3bede3c25e4e65e1e06243463f2');
export const aNolaMoore9Fixture=JSON.parse(bytes);
export function projectANolaMoore9PriorCsv(input){const f=aNolaMoore9Fixture,raw=projectButterfly4HistoricalInput(input);assert.equal(sha(raw),f.after_sha256);let out=raw;for(const z of f.changes){assert.equal(out.split(z.afterRaw).length,2);out=out.replace(z.afterRaw,z.beforeRaw)}assert.equal(sha(out),f.before_sha256);return out}
export function projectANolaMoore9PriorRoutes(input){const f=aNolaMoore9Fixture,raw=projectButterflyJPRouteHistorical(input);assert.equal(sha(raw),f.route_after_sha256);assert.equal(raw.split(f.route_marker+f.route_insert).length,2);assert.equal(raw.split(f.search_replace).length,2);const out=raw.replace(f.route_marker+f.route_insert,f.route_marker).replace(f.search_replace,f.search_marker);assert.equal(sha(out),f.route_before_sha256);return out}
