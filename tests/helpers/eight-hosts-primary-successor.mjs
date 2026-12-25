import {projectTenPriorRaw,projectTenPriorHostRows,projectTenPriorBib} from './ten-hosts-primary-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/eight-hosts-primary-2026-12-25.json',import.meta.url));
assert.equal(sha(bytes),'81d4dc53c3da2d1f6949af7f319b88ed9e22366b4b932604611f919ad4dd1ae7');
export const eightHosts=JSON.parse(bytes);
const ids=new Set(eightHosts.records.map(r=>r.record_id));
export function projectEightPriorRaw(input,{strict=false}={}){
 const raw=projectTenPriorRaw(input);
 if(sha(raw)!==eightHosts.after_sha256){
  if(strict||[...ids].some(id=>raw.includes(id)))assert.equal(sha(raw),eightHosts.after_sha256,'exact eight-host successor');
  return raw;
 }
 assert(raw.endsWith(eightHosts.added_raw));const prior=raw.slice(0,-eightHosts.added_raw.length);assert.equal(sha(prior),eightHosts.before_sha256);return prior;
}
export function projectEightPriorHostRows(input){
 input=projectTenPriorHostRows(input);
 const found=input.filter(r=>ids.has(r.record_id));if(!found.length)return input;
 assert.equal(input.length,eightHosts.after_count);assert.deepEqual(found,eightHosts.records);
 assert.deepEqual(input.slice(-eightHosts.records.length),eightHosts.records);
 const before=input.slice(0,-eightHosts.records.length);assert.equal(before.length,eightHosts.before_count);return before;
}
export function projectEightPriorBib(input,{strict=false}={}){
 const raw=projectTenPriorBib(input),b=eightHosts.bibliography;
 if(sha(raw)!==b.after_sha256){if(strict||b.entries.some(x=>raw.includes(x.key)))assert.equal(sha(raw),b.after_sha256,'exact eight-host bibliography successor');return raw;}
 assert(raw.endsWith(b.added_raw+'];\n'));const old=raw.slice(0,-b.added_raw.length-3)+'];\n';assert.equal(sha(old),b.before_sha256);return old;
}
