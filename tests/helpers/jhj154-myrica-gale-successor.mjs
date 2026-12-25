import {projectEightPriorRaw,projectEightPriorHostRows} from './eight-hosts-primary-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/jhj154-myrica-gale-production.json',import.meta.url));
assert.equal(sha(bytes),'cc0e00418b3c3a674c9afa87bc6e483f871dd3014a15d6dfdf5dc0b0430d3c1c');
export const myrica6024=JSON.parse(bytes);
const a=myrica6024.archived[0],c=myrica6024.changed[0];
export function projectMyricaPriorRaw(input,{strict=false}={}){
 const raw=projectEightPriorRaw(input),hash=sha(raw);
 if(hash!==myrica6024.after_host_csv_sha256){
  if(strict||raw.includes(c.after.reference))assert.equal(hash,myrica6024.after_host_csv_sha256,'exact Myrica successor');
  return raw;
 }
 const lines=raw.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 assert.equal(lines.length,myrica6024.after_count+1);
 assert.equal(lines[c.original_line_index-1],c.afterRaw);
 assert.equal(raw.split(a.original_text).length,1);assert.equal(raw.split(c.afterRaw).length,2);
 lines[c.original_line_index-1]=c.beforeRaw;lines.splice(a.original_line_index,0,a.original_text);
 const prior=lines.join('');assert.equal(sha(prior),myrica6024.before_host_csv_sha256);return prior;
}
export function projectMyricaPriorRow(row){
 if(row?.record_id!==c.after.record_id||row.reference!==c.after.reference)return row;
 assert.deepEqual(row,c.after);return {...c.before};
}
export function projectMyricaPriorHostRows(input){
 input=projectEightPriorHostRows(input);
 const found=input.filter(x=>x.record_id===c.after.record_id);
 if(!found.some(x=>x.reference===c.after.reference))return input;
 assert.equal(input.length,myrica6024.after_count);assert.deepEqual(found,[c.after]);
 assert(!input.some(x=>x.record_id===a.retired.record_id));
 const copy=[...input];assert.deepEqual(copy[c.original_line_index-2],c.after);copy[c.original_line_index-2]=c.before;
 copy.splice(a.original_line_index-1,0,a.retired);return copy;
}
