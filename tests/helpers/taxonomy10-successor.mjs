import {projectNonCrambidae4PriorCsv} from './nonCrambidae4-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/taxonomy10-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'bfd2cdbf3b4d607f30c59c5974ae9366ee03583dcc024f057a4b46d3331c8fbb');
export const taxonomy10Fixture=JSON.parse(bytes);
export function projectTaxonomy10PriorCsv(input){
 const f=taxonomy10Fixture,raw=projectNonCrambidae4PriorCsv(input);
 assert.equal(sha(raw),f.after_sha256);let out=raw;
 for(const z of f.changes){assert.equal(out.split(z.afterRaw).length,2);out=out.replace(z.afterRaw,z.beforeRaw)}
 assert.equal(sha(out),f.before_sha256);return out;
}
