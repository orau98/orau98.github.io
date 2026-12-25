import {projectBJHJPriorHost,projectBJHJPriorBib} from './b-jhj-original3-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/watabiki-hirano-original2-2026-12-25.json',import.meta.url));assert.equal(sha(bytes),'4bae75fb2ab1049a44e2873168cc8778f7b6e2c865f5dd6b65a76143082b3d68');
export const watabikiHiranoFixture=JSON.parse(bytes);
const txt=x=>Buffer.isBuffer(x)?x.toString('utf8'):x;
export function projectWatabikiHiranoPriorHost(input){
 let raw=txt(input);const f=watabikiHiranoFixture.host;if(sha(raw)!==f.after_sha256)raw=projectBJHJPriorHost(raw);assert.equal(sha(raw),f.after_sha256);const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...r})=>r),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(m.size,rr.length);assert.equal(rr.length,f.after_count);
 for(const z of f.additions){assert.deepEqual(m.get(z.after.record_id),z.after);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,'');}assert.equal(sha(raw),f.before_sha256);return raw;
}
export function projectWatabikiHiranoPriorBib(input){
 let raw=txt(input);const f=watabikiHiranoFixture.bib;if(sha(raw)!==f.after_sha256)raw=projectBJHJPriorBib(raw);assert.equal(sha(raw),f.after_sha256);assert.equal(raw.split(f.afterRaw).length,2);raw=raw.replace(f.afterRaw,'');assert.equal(sha(raw),f.before_sha256);return raw;
}
