import {projectNewHostPriorBib} from './seventeenth-new-host-successor.mjs';
import {projectJinboPriorRaw,projectJinboPriorRows} from './sixteenth-jinbo-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/fifteenth-memo1-2026-12-26.json',import.meta.url));
assert.equal(sha(bytes),'289b5ea40efa3689b2f78c6cd968175ef285476b24008638f87a918e43761b1e');
export const memo1=JSON.parse(bytes);
export function projectMemo1PriorRaw(input,table,{strict=false}={}){
 input=projectJinboPriorRaw(input,table);
 const f=memo1.tables[table];if(!f)return input;
 const hash=sha(input),text=input.toString('utf8');
 if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact Memo1 successor');return input;}
 const lines=text.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 assert.equal(lines.length,f.after_count+1);
 for(const r of f.rows.filter(x=>x.after)){assert.equal(lines[r.after_index],r.corrected_text,r.id);lines[r.after_index]=r.original_text;}
 for(const r of f.rows.filter(x=>!x.after).sort((a,b)=>a.original_index-b.original_index)){assert(!text.includes(r.id));lines.splice(r.original_index,0,r.original_text);}
 const prior=lines.join('');assert.equal(sha(prior),f.before_sha256);
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectMemo1PriorRows(input,table){
 input=projectJinboPriorRows(input,table);
 const f=memo1.tables[table];if(!f||input.length!==f.after_count)return input;
 const m=new Map(input.map(r=>[r.record_id,r]));
 // One archived preimage is present only when an older projection is already
 // supplied. Its own history must verify the older population, including tamper tests.
 if(f.rows.filter(r=>!r.after).every(r=>JSON.stringify(m.get(r.id))===JSON.stringify(r.before)))return input;
 assert.equal(m.size,f.after_count);
 for(const r of f.rows)r.after?assert.deepEqual(m.get(r.id),r.after):assert(!m.has(r.id));
 for(const r of memo1.retained.filter(x=>x.table===table))assert.deepEqual(m.get(r.row.record_id),r.row);
 const prior=[...input];
 for(const r of f.rows.filter(x=>x.after)){assert.equal(prior[r.after_index-1].record_id,r.id);prior[r.after_index-1]=r.before;}
 for(const r of f.rows.filter(x=>!x.after).sort((a,b)=>a.original_index-b.original_index))prior.splice(r.original_index-1,0,r.before);
 assert.equal(prior.length,f.before_count);return prior;
}
export function projectMemo1PriorMap(input){
 const original=[...input.values()],projected=projectMemo1PriorRows(original,'general_notes');
 // Preserve existing keys when no projection was performed (especially old
 // tamper tests in which record_id and Map key deliberately differ).
 return projected===original?new Map(input):new Map(projected.map(r=>[r.record_id,r]));
}
export function projectMemo1PriorBib(path,input,{strict=false}={}){
 input=projectNewHostPriorBib(path,input);
 const f=memo1.bibliography[path];if(!f)return input;
 const hash=sha(input);if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact Memo1 bibliography successor');return input;}
 const lines=input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);assert.equal(lines[f.index],f.added_line);lines.splice(f.index,1);const prior=lines.join('');assert.equal(sha(prior),f.before_sha256);return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
