import {projectWatabikiHiranoPriorHost,projectWatabikiHiranoPriorBib} from './watabiki-hirano-original2-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/terada-2015-fig-association1-2026-12-25.json',import.meta.url));assert.equal(sha(bytes),'1ff2b7249226ae0ec3a87b8f2506d6e28d470ac6f2455c41f37eaf0a9555d5f3');
export const teradaFigFixture=JSON.parse(bytes);
const text=x=>Buffer.isBuffer(x)?x.toString('utf8'):x;
export function projectTeradaFigPriorHostCsv(input){
 let raw=text(input);const f=teradaFigFixture.host;if(sha(raw)!==f.after_sha256)raw=projectWatabikiHiranoPriorHost(raw);assert.equal(sha(raw),f.after_sha256);
 const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...x})=>x),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(rr.length,m.size);assert.equal(rr.length,f.after_count);
 const z=f.addition;assert.deepEqual(m.get(z.after.record_id),z.after);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,'');
 assert.equal(sha(raw),f.before_sha256);return raw;
}
export function projectTeradaFigPriorBib(input){
 let raw=text(input);const f=teradaFigFixture.bib;if(sha(raw)!==f.after_sha256)raw=projectWatabikiHiranoPriorBib(raw);assert.equal(sha(raw),f.after_sha256);assert.equal(raw.split(f.afterRaw).length,2);raw=raw.replace(f.afterRaw,'');assert.equal(sha(raw),f.before_sha256);return raw;
}
// A previous exact guard may directly exercise its own known preimage.
// Only the sealed predecessor or sealed successor is accepted; all other bytes fail.
export function projectTeradaFigHostInput(input){
 const raw=text(input);return sha(raw)===teradaFigFixture.host.before_sha256?raw:projectTeradaFigPriorHostCsv(raw);
}
export function projectTeradaFigBibInput(input){
 const raw=text(input);return sha(raw)===teradaFigFixture.bib.before_sha256?raw:projectTeradaFigPriorBib(raw);
}
