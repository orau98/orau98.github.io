import {projectFifthPriorRaw,projectFifthPriorHostRows,projectFifthPriorBib} from './fifth-hosts-primary-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/fourth-ten-hosts-primary-2026-12-25.json',import.meta.url));
assert.equal(sha(bytes),'5e5c23779a96db6f881eb003459d32206d36ef1f119c0df3348db90a98ebb36c');
export const fourthTenHosts=JSON.parse(bytes);
const ids=new Set(fourthTenHosts.records.map(r=>r.record_id));
export function projectFourthTenPriorRaw(input,{strict=false}={}){
 const raw=projectFifthPriorRaw(input);
 if(sha(raw)!==fourthTenHosts.after_sha256){
  if(strict||[...ids].some(id=>raw.includes(id)))assert.equal(sha(raw),fourthTenHosts.after_sha256,'exact fourth-ten-host successor');
  return raw;
 }
 assert(raw.endsWith(fourthTenHosts.added_raw));const prior=raw.slice(0,-fourthTenHosts.added_raw.length);assert.equal(sha(prior),fourthTenHosts.before_sha256);return prior;
}
export function projectFourthTenPriorHostRows(input){
 input=projectFifthPriorHostRows(input);
 const found=input.filter(r=>ids.has(r.record_id));if(!found.length)return input;
 assert.equal(input.length,fourthTenHosts.after_count);assert.deepEqual(found,fourthTenHosts.records);
 assert.deepEqual(input.slice(-fourthTenHosts.records.length),fourthTenHosts.records);
 const before=input.slice(0,-fourthTenHosts.records.length);assert.equal(before.length,fourthTenHosts.before_count);return before;
}
export function projectFourthTenPriorBib(input,{strict=false}={}){
 const raw=projectFifthPriorBib(input),b=fourthTenHosts.bibliography;
 if(sha(raw)!==b.after_sha256){if(strict||b.entries.some(x=>raw.includes(x.key)))assert.equal(sha(raw),b.after_sha256,'exact fourth-ten-host bibliography successor');return raw;}
 assert(raw.endsWith(b.added_raw+'];\n'));const old=raw.slice(0,-b.added_raw.length-3)+'];\n';assert.equal(sha(old),b.before_sha256);return old;
}
