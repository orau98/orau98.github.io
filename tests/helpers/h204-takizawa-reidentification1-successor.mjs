import {projectManoTeradaPriorBib} from './mano-terada2013-successor.mjs';
import {projectPyrrhiaAdjacent8PriorCsv} from './pyrrhia-adjacent8-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');const bytes=fs.readFileSync(new URL('../../data/source_audits/h204-takizawa-reidentification1-original-2026-12-24.json',import.meta.url));assert.equal(sha(bytes),'18fbc7f7e2b6f6f0be2b077369701a806d1e98c01fff81e8b7155163606d29c1');
export const h204TakizawaReidentification1Fixture=JSON.parse(bytes);const f=h204TakizawaReidentification1Fixture;
export function projectH204TakizawaReidentification1PriorCsv(input){
 let raw=projectPyrrhiaAdjacent8PriorCsv(input);assert.equal(sha(raw),f.after_sha256);const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...z})=>z);assert.equal(rr.length,f.after_count);assert.deepEqual(rr.filter(z=>z.insect_id==='species-H204'),[f.after]);assert.equal(rr.filter(z=>z.insect_id==='species-H202').length,0);assert.equal(raw.split(f.afterRaw).length,2);raw=raw.replace(f.afterRaw,f.beforeRaw);assert.equal(sha(raw),f.before_sha256);return raw;
}
export function projectH204TakizawaReidentification1PriorBib(input){
 let raw=projectManoTeradaPriorBib(input);assert.equal(sha(raw),f.bib_after_sha256);const insert=JSON.stringify(f.bibliography,null,2).split('\n').map(l=>'  '+l).join('\n')+',\n';assert.equal(raw.split(insert).length,2);raw=raw.replace(insert,'');assert.equal(sha(raw),f.bib_before_sha256);return raw;
}
