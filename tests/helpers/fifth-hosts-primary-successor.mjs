import {projectNewHostPriorBib} from './seventeenth-new-host-successor.mjs';
import {projectSixthPriorRaw,projectSixthPriorHostRows} from './sixth-archive-primary-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/fifth-hosts-primary-2026-12-25.json',import.meta.url));
assert.equal(sha(bytes),'f3fabf842ba1772383a63137190f205eea9c7dd3f33853e48c371aa9acf00ed7');
export const fifthHosts=JSON.parse(bytes);
const ids=new Set(fifthHosts.records.map(r=>r.record_id));
export function projectFifthPriorRaw(input,{strict=false}={}){
 const raw=projectSixthPriorRaw(input);
 if(sha(raw)!==fifthHosts.after_sha256){
  if(strict||[...ids].some(id=>raw.includes(id)))assert.equal(sha(raw),fifthHosts.after_sha256,'exact fifth-host successor');
  return raw;
 }
 assert(raw.endsWith(fifthHosts.added_raw));const prior=raw.slice(0,-fifthHosts.added_raw.length);assert.equal(sha(prior),fifthHosts.before_sha256);return prior;
}
export function projectFifthPriorHostRows(input){
 input=projectSixthPriorHostRows(input);
 const found=input.filter(r=>ids.has(r.record_id));if(!found.length)return input;
 assert.equal(input.length,fifthHosts.after_count);assert.deepEqual(found,fifthHosts.records);
 assert.deepEqual(input.slice(-fifthHosts.records.length),fifthHosts.records);
 const before=input.slice(0,-fifthHosts.records.length);assert.equal(before.length,fifthHosts.before_count);return before;
}
export function projectFifthPriorBib(input,{strict=false}={}){
 const raw=projectNewHostPriorBib('src/utils/bibliographySupplement.js',input).toString('utf8'),b=fifthHosts.bibliography;
 if(sha(raw)!==b.after_sha256){if(strict||b.entries.some(x=>raw.includes(x.key)))assert.equal(sha(raw),b.after_sha256,'exact fifth-host bibliography successor');return raw;}
 assert(raw.endsWith(b.added_raw+'];\n'));const old=raw.slice(0,-b.added_raw.length-3)+'];\n';assert.equal(sha(old),b.before_sha256);return old;
}
