import {projectStdIICaptive8PriorCsv} from './stdII-captive8-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');const bytes=fs.readFileSync(new URL('../../data/source_audits/standard-IV-host-add4-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'1e65f503be6a58032a87086865f1a7da01782b619b8d0bbde337ab536638237d');
export const stdIVHostAdd4Fixture=JSON.parse(bytes);const f=stdIVHostAdd4Fixture;
export function projectStdIVHostAdd4PriorCsv(input){
 let raw=projectStdIICaptive8PriorCsv(input);assert.equal(sha(raw),f.after_sha256);
 const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(rr.length,m.size);assert.equal(rr.length,f.after_count);
 const suffix=f.additions.map(z=>z.candidateRaw).join('');assert.ok(raw.endsWith(suffix));
 for(const z of f.additions){assert.deepEqual(m.get(z.candidate.record_id),z.candidate,z.candidate.record_id);assert.equal(raw.split(z.candidateRaw).length,2);for(const retained of z.retainedSameTaxon)assert.deepEqual(m.get(retained.record_id),retained);}
 raw=raw.slice(0,-suffix.length);assert.equal(sha(raw),f.before_sha256);return raw;
}
