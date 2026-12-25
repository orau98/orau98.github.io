import {projectThirteenthPriorRaw} from './thirteenth-taxonomy-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/twelfth-two-taxon-identities-2026-12-26.json',import.meta.url));
assert.equal(sha(bytes),'8edc2ea1f8c0d2495ef27d4b1939bff4ed1b9da7e198cffffceae8f26f965269');
export const twelfth=JSON.parse(bytes);
export function projectTwelfthPriorRaw(input,table,{strict=false}={}){
 if(table!=='insects')return input;
 if(!strict)input=projectThirteenthPriorRaw(input,table);
 const text=input.toString('utf8'),h=sha(input);
 if(h!==twelfth.after_sha256){if(strict||twelfth.changes.some(c=>text.includes(c.after_raw)))assert.equal(h,twelfth.after_sha256,'exact twelfth successor');return input;}
 const lines=text.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 assert.equal(lines.length,twelfth.row_count+1);
 for(const c of twelfth.changes){
  assert.equal(text.split(c.after_raw).length,2); assert.equal(text.split(c.before_raw).length,1);
  assert.equal(lines[c.index],c.after_raw);lines[c.index]=c.before_raw;
 }
 const prior=lines.join('');assert.equal(sha(prior),twelfth.before_sha256);
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
