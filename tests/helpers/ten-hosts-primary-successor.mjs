import {projectNextTenPriorRaw,projectNextTenPriorHostRows,projectNextTenPriorBib} from './next-ten-hosts-primary-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/ten-hosts-primary-2026-12-25.json',import.meta.url));
assert.equal(sha(bytes),'b76bd2acb0f5a99285b418bb81ec878ec536e3811ef67c6e3d484c087624cc3e');
export const tenHosts=JSON.parse(bytes);
const ids=new Set(tenHosts.records.map(r=>r.record_id));
export function projectTenPriorRaw(input,{strict=false}={}){
 const raw=projectNextTenPriorRaw(input);
 if(sha(raw)!==tenHosts.after_sha256){
  if(strict||[...ids].some(id=>raw.includes(id)))assert.equal(sha(raw),tenHosts.after_sha256,'exact ten-host successor');
  return raw;
 }
 assert(raw.endsWith(tenHosts.added_raw));const prior=raw.slice(0,-tenHosts.added_raw.length);assert.equal(sha(prior),tenHosts.before_sha256);return prior;
}
export function projectTenPriorHostRows(input){
 input=projectNextTenPriorHostRows(input);
 const found=input.filter(r=>ids.has(r.record_id));if(!found.length)return input;
 assert.equal(input.length,tenHosts.after_count);assert.deepEqual(found,tenHosts.records);
 assert.deepEqual(input.slice(-tenHosts.records.length),tenHosts.records);
 const before=input.slice(0,-tenHosts.records.length);assert.equal(before.length,tenHosts.before_count);return before;
}
export function projectTenPriorBib(input,{strict=false}={}){
 const raw=projectNextTenPriorBib(input),b=tenHosts.bibliography;
 if(sha(raw)!==b.after_sha256){if(strict||b.entries.some(x=>raw.includes(x.key)))assert.equal(sha(raw),b.after_sha256,'exact ten-host bibliography successor');return raw;}
 assert(raw.endsWith(b.added_raw+'];\n'));const old=raw.slice(0,-b.added_raw.length-3)+'];\n';assert.equal(sha(old),b.before_sha256);return old;
}
