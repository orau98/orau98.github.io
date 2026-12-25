import {projectThirdTenPriorRaw,projectThirdTenPriorHostRows,projectThirdTenPriorBib} from './third-ten-hosts-primary-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/next-ten-hosts-primary-2026-12-25.json',import.meta.url));
assert.equal(sha(bytes),'da26b5af37adf7b8a7b7766957986cff30426649b76f1a720b37ebd21e2f04fe');
export const nextTenHosts=JSON.parse(bytes);
const ids=new Set(nextTenHosts.records.map(r=>r.record_id));
export function projectNextTenPriorRaw(input,{strict=false}={}){
 const raw=projectThirdTenPriorRaw(input);
 if(sha(raw)!==nextTenHosts.after_sha256){
  if(strict||[...ids].some(id=>raw.includes(id)))assert.equal(sha(raw),nextTenHosts.after_sha256,'exact next-ten-host successor');
  return raw;
 }
 assert(raw.endsWith(nextTenHosts.added_raw));const prior=raw.slice(0,-nextTenHosts.added_raw.length);assert.equal(sha(prior),nextTenHosts.before_sha256);return prior;
}
export function projectNextTenPriorHostRows(input){
 input=projectThirdTenPriorHostRows(input);
 const found=input.filter(r=>ids.has(r.record_id));if(!found.length)return input;
 assert.equal(input.length,nextTenHosts.after_count);assert.deepEqual(found,nextTenHosts.records);
 assert.deepEqual(input.slice(-nextTenHosts.records.length),nextTenHosts.records);
 const before=input.slice(0,-nextTenHosts.records.length);assert.equal(before.length,nextTenHosts.before_count);return before;
}
export function projectNextTenPriorBib(input,{strict=false}={}){
 const raw=projectThirdTenPriorBib(input),b=nextTenHosts.bibliography;
 if(sha(raw)!==b.after_sha256){if(strict||(b.entries.some(x=>raw.includes(x.key))||raw.includes(b.replaced_new)))assert.equal(sha(raw),b.after_sha256,'exact next-ten-host bibliography successor');return raw;}
 assert(raw.endsWith(b.added_raw+'];\n'));const intermediate=raw.slice(0,-b.added_raw.length-3)+'];\n';assert.equal(intermediate.split(b.replaced_new).length,2);const old=intermediate.replace(b.replaced_new,b.replaced_old);assert.equal(sha(old),b.before_sha256);return old;
}
