import { projectNext33PriorRaw, projectNext33PriorRows, projectNext33PriorBib } from '../../scripts/lib/next33History.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/twenty-fifth-source-additions-2026-12-26.json',import.meta.url));
assert.equal(sha(bytes),'00450529b72b0e5efc7ad7d6e74d75b58b6df5123e0979d0aa71bd1907176a54');
export const future8=JSON.parse(bytes);
export function projectFuture8PriorRaw(input,table,{strict=false}={}){
  input=projectNext33PriorRaw(input,table);
  const f=future8.tables[table];if(!f)return input;
  const hash=sha(input);if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact future8 successor');return input;}
  const lines=input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);assert.equal(lines.length,f.after_count+1);
  for(const r of [...f.rows].sort((a,b)=>b.after_index-a.after_index)){
    assert.equal(lines[r.after_index],r.corrected_text,r.id);
    if(r.before===null)lines.splice(r.after_index,1);else lines[r.after_index]=r.original_text;
  }
  const prev=lines.join('');assert.equal(sha(prev),f.before_sha256);
  return Buffer.isBuffer(input)?Buffer.from(prev):prev;
}
export function projectFuture8PriorRows(input,table){
  input=projectNext33PriorRows(input,table);
  const f=future8.tables[table];if(!f||input.length!==f.after_count)return input;
  const key=f.id_key,m=new Map(input.map(r=>[r[key],r]));
  if(!f.rows.every(r=>isDeepStrictEqual(m.get(r.id),r.after)))return input;
  assert.equal(m.size,f.after_count);const old=[...input];
  for(const r of [...f.rows].sort((a,b)=>b.after_index-a.after_index)){
    assert.equal(old[r.after_index-1][key],r.id);
    if(r.before===null)old.splice(r.after_index-1,1);else old[r.after_index-1]=r.before;
  }
  assert.equal(old.length,f.before_count);return old;
}
export function projectFuture8PriorBib(path,input,{strict=false}={}){
  input=projectNext33PriorBib(path,input);
  if(path!=='src/utils/bibliographySupplement.js')return input;
  const f=future8.bibliography,hash=sha(input);
  if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact future8 bibliography successor');return input;}
  const current=input.toString('utf8'),suffix=f.append_text+'];\n';assert.ok(current.endsWith(suffix));
  let prev=current.slice(0,-suffix.length)+'];\n';
  for(const u of [...f.updates].reverse()){
    assert.equal(prev.split(u.new_text).length,2,u.key);prev=prev.replace(u.new_text,u.old_text);
  }
  assert.equal(sha(prev),f.before_sha256);return Buffer.isBuffer(input)?Buffer.from(prev):prev;
}

export function projectFuture8PriorEntry(entry){
  const update=future8.bibliography.updates.find(x=>x.key===entry.key);
  if(!update)return entry;
  const pageLinks={...entry.pageLinks};
  for(const [key,url] of Object.entries(update.added_pageLinks)){
    assert.ok(Object.hasOwn(pageLinks,key),key);
    assert.equal(pageLinks[key],url,key);
    delete pageLinks[key];
  }
  return {...entry,pageLinks};
}
