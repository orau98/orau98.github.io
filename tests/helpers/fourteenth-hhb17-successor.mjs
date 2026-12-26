import {projectMemo1PriorRaw,projectMemo1PriorRows,projectMemo1PriorBib} from './fifteenth-memo1-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const rawFixture=fs.readFileSync(new URL('../../data/source_audits/fourteenth-hhb17-2026-12-26.json',import.meta.url));
assert.equal(sha(rawFixture),'7fbf3f7fcfea93375b6ea5f697e6f189947a64fee2882863efa02edbaadabeef');
export const hhb17=JSON.parse(rawFixture);
const rowText=x=>x.toString('utf8');
const same=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
export function projectFourteenthPriorRaw(input,table,{strict=false}={}){
 if(table!=='hostplants')return input;
 input=projectMemo1PriorRaw(input,table);
 const f=hhb17.raw_delta, t=rowText(input), hash=sha(input);
 if(hash!==f.after_sha256){
  if(strict||hhb17.rows.some(r=>r.corrected_text&&t.includes(r.corrected_text)))assert.equal(hash,f.after_sha256,'exact HHB17 successor');
  return input;
 }
 const lines=t.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 assert.equal(lines.length,f.after_count+1);
 for(const r of hhb17.rows.filter(r=>r.after!==null)){
  assert.equal(lines[r.after_index],r.corrected_text,r.id);lines[r.after_index]=r.original_text;
 }
 for(const r of hhb17.rows.filter(r=>r.after===null).sort((a,b)=>a.original_index-b.original_index)){
  assert(!t.includes(r.id),r.id);lines.splice(r.original_index,0,r.original_text);
 }
 const prior=lines.join('');assert.equal(sha(prior),f.before_sha256);
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectFourteenthPriorHostRows(input){
 input=projectMemo1PriorRows(input,'hostplants');
 const f=hhb17.raw_delta,m=new Map(input.map(r=>[r.record_id,r]));
 if(!hhb17.rows.some(r=>r.after!==null&&same(m.get(r.id),r.after)))return input;
 assert.equal(input.length,f.after_count);
 for(const r of hhb17.rows)r.after===null?assert(!m.has(r.id)):assert.deepEqual(m.get(r.id),r.after);
 const prior=[...input];
 for(const r of hhb17.rows.filter(r=>r.after!==null)){assert.equal(prior[r.after_index-1].record_id,r.id);prior[r.after_index-1]=r.before;}
 for(const r of hhb17.rows.filter(r=>r.after===null).sort((a,b)=>a.original_index-b.original_index))prior.splice(r.original_index-1,0,r.before);
 assert.equal(prior.length,f.before_count);return prior;
}
export function projectFourteenthPriorBibliography(path,input,{strict=false}={}){
 input=projectMemo1PriorBib(path,input);
 const f=hhb17.bibliography[path];if(!f)return input;
 const t=rowText(input),hash=sha(input);
 if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact HHB17 bibliography successor');return input;}
 const lines=t.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 for(const c of [...f.changes].sort((a,b)=>b.after_index-a.after_index)){
  assert.deepEqual(lines.slice(c.after_index,c.after_index+c.after_lines.length),c.after_lines);
  lines.splice(c.after_index,c.after_lines.length,...c.before_lines);
 }
 const prior=lines.join('');assert.equal(sha(prior),f.before_sha256);
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
