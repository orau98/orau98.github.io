import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {projectMenippusPriorRaw} from './nineteenth-menippus-successor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/thirteenth-two-provisional-identities-2026-12-26.json',import.meta.url));
assert.equal(sha(bytes),'f8d4e8eda4878ca6fb12018e3bd848758a87648c7276da6519f6d9882e72e084');
export const thirteenth=JSON.parse(bytes);
export function projectThirteenthPriorRaw(input,table,{strict=false}={}){
 if(table!=='insects')return input;
 input=projectMenippusPriorRaw(input,table);
 const text=input.toString('utf8'),h=sha(input);
 if(h!==thirteenth.after_sha256){if(strict||thirteenth.changes.some(c=>text.includes(c.after_raw)))assert.equal(h,thirteenth.after_sha256,'exact thirteenth successor');return input;}
 const lines=text.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 assert.equal(lines.length,thirteenth.row_count+1);
 for(const c of thirteenth.changes){
  assert.equal(text.split(c.after_raw).length,2); assert.equal(text.split(c.before_raw).length,1);
  assert.equal(lines[c.index],c.after_raw);lines[c.index]=c.before_raw;
 }
 const prior=lines.join('');assert.equal(sha(prior),thirteenth.before_sha256);
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
