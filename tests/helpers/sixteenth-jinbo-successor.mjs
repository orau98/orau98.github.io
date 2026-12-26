import fs from 'node:fs';
import {projectNewHostPriorRaw,projectNewHostPriorRows} from './seventeenth-new-host-successor.mjs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/sixteenth-jinbo-osada-2026-12-26.json',import.meta.url));
assert.equal(sha(bytes),'2f3a4e9048ccffe39acd2b2c40f44454137a115bd7ce41865717ec5795f8a920');
export const jinbo=JSON.parse(bytes);
export function projectJinboPriorRaw(input,table,{strict=false}={}){
 input=projectNewHostPriorRaw(input,table);
 const f=jinbo.tables[table];if(!f)return input;
 const hash=sha(input),text=input.toString('utf8');
 if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact Jinbo/Osada successor');return input;}
 const lines=text.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);assert.equal(lines.length,f.after_count+1);
 for(const r of f.rows.filter(x=>x.after)){assert.equal(lines[r.after_index],r.corrected_text,r.id);lines[r.after_index]=r.original_text;}
 for(const r of f.rows.filter(x=>!x.after).sort((a,b)=>a.original_index-b.original_index)){assert(!text.includes(r.id));lines.splice(r.original_index,0,r.original_text);}
 const prior=lines.join('');assert.equal(sha(prior),f.before_sha256);return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectJinboPriorRows(input,table){
 input=projectNewHostPriorRows(input,table);
 const f=jinbo.tables[table];if(!f||input.length!==f.after_count)return input;
 const m=new Map(input.map(r=>[r.record_id,r]));
 if(f.rows.every(r=>JSON.stringify(m.get(r.id))===JSON.stringify(r.before)))return input;
 // A historical population of the same size with different target records is not this successor.
 if(!f.rows.every(r=>r.after?JSON.stringify(m.get(r.id))===JSON.stringify(r.after):!m.has(r.id)))return input;
 assert.equal(m.size,f.after_count);
 for(const r of jinbo.retained.filter(x=>x.table===table))assert.deepEqual(m.get(r.row.record_id),r.row);
 const prior=[...input];
 for(const r of f.rows.filter(x=>x.after)){assert.equal(prior[r.after_index-1].record_id,r.id);prior[r.after_index-1]=r.before;}
 for(const r of f.rows.filter(x=>!x.after).sort((a,b)=>a.original_index-b.original_index))prior.splice(r.original_index-1,0,r.before);
 assert.equal(prior.length,f.before_count);return prior;
}
