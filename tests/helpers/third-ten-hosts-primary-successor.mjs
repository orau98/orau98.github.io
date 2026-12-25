import {projectFourthTenPriorRaw,projectFourthTenPriorHostRows,projectFourthTenPriorBib} from './fourth-ten-hosts-primary-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/third-ten-hosts-primary-2026-12-25.json',import.meta.url));
assert.equal(sha(bytes),'86ca6d9d7cb49c80e65e9d410850c879d07a0a0178e7629622f26a11668e9750');
export const thirdTenHosts=JSON.parse(bytes);
const ids=new Set(thirdTenHosts.records.map(r=>r.record_id));
export function projectThirdTenPriorRaw(input,{strict=false}={}){
 const raw=projectFourthTenPriorRaw(input);
 if(sha(raw)!==thirdTenHosts.after_sha256){
  if(strict||[...ids].some(id=>raw.includes(id)))assert.equal(sha(raw),thirdTenHosts.after_sha256,'exact third-ten-host successor');
  return raw;
 }
 assert(raw.endsWith(thirdTenHosts.added_raw));const prior=raw.slice(0,-thirdTenHosts.added_raw.length);assert.equal(sha(prior),thirdTenHosts.before_sha256);return prior;
}
export function projectThirdTenPriorHostRows(input){
 input=projectFourthTenPriorHostRows(input);
 const found=input.filter(r=>ids.has(r.record_id));if(!found.length)return input;
 assert.equal(input.length,thirdTenHosts.after_count);assert.deepEqual(found,thirdTenHosts.records);
 assert.deepEqual(input.slice(-thirdTenHosts.records.length),thirdTenHosts.records);
 const before=input.slice(0,-thirdTenHosts.records.length);assert.equal(before.length,thirdTenHosts.before_count);return before;
}
export function projectThirdTenPriorBib(input,{strict=false}={}){
 const raw=projectFourthTenPriorBib(input),b=thirdTenHosts.bibliography;
 if(sha(raw)!==b.after_sha256){if(strict||b.entries.some(x=>raw.includes(x.key)))assert.equal(sha(raw),b.after_sha256,'exact third-ten-host bibliography successor');return raw;}
 assert(raw.endsWith(b.added_raw+'];\n'));const old=raw.slice(0,-b.added_raw.length-3)+'];\n';assert.equal(sha(old),b.before_sha256);return old;
}
