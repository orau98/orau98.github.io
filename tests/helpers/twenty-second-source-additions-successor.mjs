import {projectLater40PriorRaw,projectLater40PriorRows,projectLater40PriorBib} from './twenty-third-source-additions-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/twenty-second-source-additions-2026-12-26.json',import.meta.url));
assert.equal(sha(bytes),'8561575f20d27b7a937af1a1d1631512e65395b1ef7c2c25d5992d22220a6e09');
export const sourceAdditions=JSON.parse(bytes);
export function projectSourceAdditionsPriorRaw(input,table,{strict=false}={}){
  input=projectLater40PriorRaw(input,table);
  const f=sourceAdditions.tables[table];if(!f)return input;
  const hash=sha(input);if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact source-addition successor');return input;}
  const lines=input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);assert.equal(lines.length,f.after_count+1);
  for(const r of [...f.rows].sort((a,b)=>b.after_index-a.after_index)){
    assert.equal(lines[r.after_index],r.corrected_text,r.id);
    if(r.before===null)lines.splice(r.after_index,1);else lines[r.after_index]=r.original_text;
  }
  const previous=lines.join('');assert.equal(sha(previous),f.before_sha256);
  return Buffer.isBuffer(input)?Buffer.from(previous):previous;
}
export function projectSourceAdditionsPriorRows(input,table){
  input=projectLater40PriorRows(input,table);
  const f=sourceAdditions.tables[table];if(!f||input.length!==f.after_count)return input;
  const key=f.id_key,m=new Map(input.map(r=>[r[key],r]));
  if(!f.rows.every(r=>isDeepStrictEqual(m.get(r.id),r.after)))return input;
  assert.equal(m.size,f.after_count);const old=[...input];
  for(const r of [...f.rows].sort((a,b)=>b.after_index-a.after_index)){
    assert.equal(old[r.after_index-1][key],r.id);
    if(r.before===null)old.splice(r.after_index-1,1);else old[r.after_index-1]=r.before;
  }
  assert.equal(old.length,f.before_count);return old;
}

export function projectSourceAdditionsPriorBib(path,input,{strict=false}={}){
  input=projectLater40PriorBib(path,input);
  if(path!=='src/utils/bibliographySupplement.js')return input;
  const f=sourceAdditions.bibliography,hash=sha(input);
  if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact source-addition bibliography successor');return input;}
  const current=input.toString('utf8'),suffix=f.append_text+'];\n';assert.ok(current.endsWith(suffix));
  const prev=current.slice(0,-suffix.length)+'];\n';assert.equal(prev.split(f.new_text).length,2);
  const prior=prev.replace(f.new_text,f.old_text);assert.equal(sha(prior),f.before_sha256);
  return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
