import {projectFourteenthPriorRaw,projectFourteenthPriorHostRows,projectFourteenthPriorBibliography} from './fourteenth-hhb17-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
export const shaNinth=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/ninth-three-host-source-corrections-2026-12-26.json',import.meta.url));
assert.equal(shaNinth(bytes),'a80dca3d52595dc7b562846eec5ca04aab44ca978c33bf371f72b6957802a8c1');
export const ninth=JSON.parse(bytes);
export function projectNinthPriorRaw(input,table,{strict=false}={}){
 if(table!=='hostplants')return input;
 if(!strict)input=projectFourteenthPriorRaw(input,table);
 const f=ninth,raw=input.toString('utf8'),hash=shaNinth(raw);
 if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact ninth successor');return input;}
 const lines=raw.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);assert.equal(lines.length,f.row_count+1);
 for(const c of f.changes){assert.equal(lines[c.line_index],c.corrected_text,c.id);lines[c.line_index]=c.original_text;}
 const prior=lines.join('');assert.equal(shaNinth(prior),f.before_sha256);
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectNinthPriorHostRows(input){
 input=projectFourteenthPriorHostRows(input);
 if(input.length!==ninth.row_count)return input;
 const map=new Map(input.map(r=>[r.record_id,r]));
 if(!ninth.changes.every(c=>JSON.stringify(map.get(c.id))===JSON.stringify(c.after)))return input;
 for(const c of ninth.changes)assert.deepEqual(map.get(c.id),c.after);
 const prior=new Map(ninth.changes.map(c=>[c.id,c.before]));return input.map(r=>prior.get(r.record_id)||r);
}
export function projectNinthPriorBibliography(path,input,{strict=false}={}){
 if(!strict)input=projectFourteenthPriorBibliography(path,input);
 const f=ninth.bibliography[path];if(!f)return input;
 const raw=input.toString('utf8'),hash=shaNinth(raw);
 if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact ninth bibliography successor');return input;}
 const lines=raw.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 for(const c of [...f.changes].sort((a,b)=>b.after_index-a.after_index)){
  assert.deepEqual(lines.slice(c.after_index,c.after_index+c.after_lines.length),c.after_lines);
  lines.splice(c.after_index,c.after_lines.length,...c.before_lines);
 }
 const prior=lines.join('');assert.equal(shaNinth(prior),f.before_sha256);
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
