import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/b-jhj-original3-2026-12-25.json',import.meta.url));assert.equal(sha(bytes),'564b66fc6e643a1bb69de28b709a8b7f4704b7b2dc12e98256e10920e741197e');
export const bjhjFixture=JSON.parse(bytes);
const txt=x=>Buffer.isBuffer(x)?x.toString('utf8'):x;
export function projectBJHJPriorHost(input){
 let raw=txt(input);const f=bjhjFixture.host;assert.equal(sha(raw),f.after_sha256);const rr=toObjects(parseCsv(raw)).map(({__recordIndex,...r})=>r),m=new Map(rr.map(z=>[z.record_id,z]));assert.equal(m.size,rr.length);assert.equal(rr.length,f.after_count);
 for(const z of f.additions){assert.deepEqual(m.get(z.after.record_id),z.after);assert.equal(raw.split(z.afterRaw).length,2);raw=raw.replace(z.afterRaw,'');}assert.equal(sha(raw),f.before_sha256);return raw;
}
export function projectBJHJPriorBib(input){
 let raw=txt(input);const f=bjhjFixture.bib;assert.equal(sha(raw),f.after_sha256);assert.equal(raw.split(f.afterRaw).length,2);raw=raw.replace(f.afterRaw,'');assert.equal(sha(raw),f.before_sha256);return raw;
}
