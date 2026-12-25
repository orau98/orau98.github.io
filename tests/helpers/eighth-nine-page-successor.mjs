import {projectNinthPriorRaw,projectNinthPriorHostRows,projectNinthPriorBibliography} from './ninth-three-host-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
export const shaEighth=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/eighth-nine-page-precision-2026-12-26.json',import.meta.url));
assert.equal(shaEighth(bytes),'2410d6135c4c79f0ce77398efa310271ba85847c6114da3940b40705ee1e228c');
export const eighth=JSON.parse(bytes);
export function projectEighthPriorRaw(input,table,{strict=false}={}){
 if(table!=='hostplants')return input;
 input=projectNinthPriorRaw(input,table);
 const f=eighth,raw=input.toString('utf8'),hash=shaEighth(raw);
 if(hash!==f.after_sha256){
  if(strict)assert.equal(hash,f.after_sha256,'exact eighth successor');
  return input;
 }
 const lines=raw.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 assert.equal(lines.length,f.row_count+1);
 for(const c of f.changes){assert.equal(lines[c.line_index],c.corrected_text,c.id);lines[c.line_index]=c.original_text;}
 const prior=lines.join('');assert.equal(shaEighth(prior),f.before_sha256);
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectEighthPriorHostRows(input){
 input=projectNinthPriorHostRows(input);
 if(input.length!==eighth.row_count)return input;
 const m=new Map(input.map(r=>[r.record_id,r]));
 if(!eighth.changes.every(c=>JSON.stringify(m.get(c.id))===JSON.stringify(c.after)))return input;
 for(const c of eighth.changes)assert.deepEqual(m.get(c.id),c.after);
 const change=new Map(eighth.changes.map(c=>[c.id,c.before]));
 return input.map(r=>change.get(r.record_id)||r);
}

export function projectEighthPriorBibliography(path,input,{strict=false}={}){
 input=projectNinthPriorBibliography(path,input);
 const f=eighth.bibliography[path];if(!f)return input;
 const raw=input.toString('utf8'),hash=shaEighth(raw);
 if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact eighth bibliography successor');return input;}
 const lines=raw.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 for(const c of [...f.changes].sort((a,b)=>b.after_index-a.after_index)){
  assert.deepEqual(lines.slice(c.after_index,c.after_index+c.after_lines.length),c.after_lines);
  lines.splice(c.after_index,c.after_lines.length,...c.before_lines);
 }
 const prior=lines.join('');assert.equal(shaEighth(prior),f.before_sha256);
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
