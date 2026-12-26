import {projectMemo1PriorRaw,projectMemo1PriorMap} from './fifteenth-memo1-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/tenth-butterfly-season-archive-2026-12-26.json',import.meta.url));
assert.equal(sha(bytes),'ddf8eab330eb230b76710a2ee932b2d6fd66b8fd8510dc748c91fd2cfaf5fa5c');
export const tenth=JSON.parse(bytes);
export function projectTenthPriorRaw(input,table,{strict=false}={}){
 if(table!=='general_notes')return input;
 input=projectMemo1PriorRaw(input,table);
 const text=input.toString('utf8'),h=sha(input);
 if(h!==tenth.after_sha256){if(strict)assert.equal(h,tenth.after_sha256,'exact tenth successor');return input;}
 assert.equal(text.split(tenth.archive_raw).length,1);
 const lines=text.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 assert.equal(lines.length,tenth.after_count+1);
 lines.splice(tenth.archive_index,0,tenth.archive_raw);
 const prior=lines.join('');assert.equal(sha(prior),tenth.before_sha256);
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectTenthPriorNoteMap(input){
 const m=projectMemo1PriorMap(input);
 if(m.has(tenth.before.record_id)||m.size!==tenth.after_count)return m;
 for(const row of tenth.retained)assert.deepEqual(m.get(row.record_id),row);
 const entries=[...m];entries.splice(tenth.archive_index-1,0,[tenth.before.record_id,{...tenth.before}]);
 return new Map(entries);
}
