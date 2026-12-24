import {projectH204TakizawaReidentification1PriorCsv,projectH204TakizawaReidentification1PriorBib} from './h204-takizawa-reidentification1-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');const bytes=fs.readFileSync(new URL('../../data/source_audits/h202-takizawa-host-add1-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'11acff10842ced1b552f83ea868df3f4ea8e88b786eb6cf7487e552da4b341e8');
export const h202TakizawaHostAdd1Fixture=JSON.parse(bytes);const f=h202TakizawaHostAdd1Fixture;
export function projectH202TakizawaHostAdd1PriorCsv(input){return projectH202TakizawaHostAdd1PriorCsvHistorical(projectH204TakizawaReidentification1PriorCsv(input));}
export function projectH202TakizawaHostAdd1PriorCsvHistorical(input){
 let raw=Buffer.isBuffer(input)?input.toString('utf8'):input;assert.equal(sha(raw),f.after_sha256);
 const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(rr.length,m.size);assert.equal(rr.length,f.after_count);
 const suffix=f.additions.map(z=>z.candidateRaw).join('');assert.ok(raw.endsWith(suffix));
 for(const z of f.additions){assert.deepEqual(m.get(z.candidate.record_id),z.candidate,z.candidate.record_id);assert.equal(raw.split(z.candidateRaw).length,2);for(const retained of z.retainedSameTaxon)assert.deepEqual(m.get(retained.record_id),retained);}
 raw=raw.slice(0,-suffix.length);assert.equal(sha(raw),f.before_sha256);return raw;
}

export function projectH202TakizawaHostAdd1PriorBib(input){return projectH202TakizawaHostAdd1PriorBibHistorical(projectH204TakizawaReidentification1PriorBib(input));}
export function projectH202TakizawaHostAdd1PriorBibHistorical(input){
 let raw=Buffer.isBuffer(input)?input.toString('utf8'):input;assert.equal(sha(raw),f.bib_after_sha256);
 const insert=JSON.stringify(f.bibliography,null,2).split('\n').map(l=>'  '+l).join('\n')+',\n';assert.equal(raw.split(insert).length,2);raw=raw.replace(insert,'');assert.equal(sha(raw),f.bib_before_sha256);return raw;
}
