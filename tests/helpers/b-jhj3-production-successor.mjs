import {projectTamaderaPriorRaw,projectTamaderaPriorHostRows,projectTamaderaPriorBib} from './tamadera2025-21795-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../../scripts/lib/csvQuality.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/b-jhj3-production-2026-12-25.json',import.meta.url));
assert.equal(sha(bytes),'321b20b4936effb09a7c390923efe8ea7eb6dedc617303bfbd0a89987d2df0e5');
export const b3=JSON.parse(bytes);
const ids=new Set(b3.records.map(r=>r.record_id));
export function projectB3PriorRaw(input,{strict=false}={}){
 const raw=projectTamaderaPriorRaw(input,'hostplants.csv'),h=sha(raw),parsed=parseCsv(raw),all=toObjects(parsed),found=all.filter(r=>ids.has(r.record_id));
 if(!found.length&&!strict)return raw;
 assert.equal(h,b3.after_sha256,'entire successor population');
 assert.equal(all.length,22090);
 assert.deepEqual(found.map(({__recordIndex,...r})=>r),b3.records);
 assert.deepEqual(all.slice(-3).map(r=>r.record_id),b3.records.map(r=>r.record_id));
 const prior=raw.slice(0,parsed.records[found[0].__recordIndex].start);
 assert.equal(sha(prior),b3.before_sha256,'entire predecessor population');
 return prior;
}
export function projectB3PriorHostRows(input){
 input=projectTamaderaPriorHostRows(input);const found=input.filter(r=>ids.has(r.record_id));if(!found.length)return input;
 assert.equal(input.length,22090);assert.deepEqual(found,b3.records);
 assert.deepEqual(input.slice(-3),b3.records);return input.slice(0,-3);
}
export function projectB3PriorBib(input){
 const raw=projectTamaderaPriorBib(input);assert.equal(sha(raw),b3.bib_after_sha256);
 const suffix=b3.bib_lines.join('\n')+'\n];\n';assert.ok(raw.endsWith(suffix));
 const prior=raw.slice(0,-suffix.length)+'];\n';assert.equal(sha(prior),b3.bib_before_sha256);return prior;
}
