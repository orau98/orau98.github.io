import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/eleventh-author-parentheses-2026-12-26.json',import.meta.url));
assert.equal(sha(bytes),'bb35ac3c1a6866d965d50ad2cd47a5c1502b8db9d83c6646bb6f87f907fad1e0');
export const eleventh=JSON.parse(bytes);
export function projectEleventhPriorRaw(input,table,{strict=false}={}){
 if(table!=='insects')return input;
 const text=input.toString('utf8'),h=sha(input);
 if(h!==eleventh.after_sha256){if(strict||text.includes(eleventh.after_raw))assert.equal(h,eleventh.after_sha256,'exact eleventh successor');return input;}
 assert.equal(text.split(eleventh.after_raw).length,2);assert.equal(text.split(eleventh.before_raw).length,1);
 const lines=text.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 assert.equal(lines.length,eleventh.row_count+1);assert.equal(lines[eleventh.index],eleventh.after_raw);lines[eleventh.index]=eleventh.before_raw;
 const prior=lines.join('');assert.equal(sha(prior),eleventh.before_sha256);return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
