import { beforeAdultEcologyRaw, beforeAdultEcologyRows, beforeEcologyBibliography } from './adult-ecology-history.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/twenty-fourth-source-additions-2026-12-26.json',import.meta.url));
assert.equal(sha(bytes),'d1b7335a89f5073ed1712736533c5ab55ba094caf46aea69462e79138260ca8a');
export const future45=JSON.parse(bytes);
export function projectFuture45PriorRaw(input,table,{strict=false}={}){
  input=beforeAdultEcologyRaw(input,table);
  const f=future45.tables[table];if(!f)return input;
  const hash=sha(input);if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact future45 successor');return input;}
  const lines=input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);assert.equal(lines.length,f.after_count+1);
  for(const r of [...f.rows].sort((a,b)=>b.after_index-a.after_index)){
    assert.equal(lines[r.after_index],r.corrected_text,r.id);
    if(r.before===null)lines.splice(r.after_index,1);else lines[r.after_index]=r.original_text;
  }
  const prev=lines.join('');assert.equal(sha(prev),f.before_sha256);
  return Buffer.isBuffer(input)?Buffer.from(prev):prev;
}
export function projectFuture45PriorRows(input,table){
  input=beforeAdultEcologyRows(input,table);
  const f=future45.tables[table];if(!f||input.length!==f.after_count)return input;
  const key=f.id_key,m=new Map(input.map(r=>[r[key],r]));
  if(!f.rows.every(r=>isDeepStrictEqual(m.get(r.id),r.after)))return input;
  assert.equal(m.size,f.after_count);const old=[...input];
  for(const r of [...f.rows].sort((a,b)=>b.after_index-a.after_index)){
    assert.equal(old[r.after_index-1][key],r.id);
    if(r.before===null)old.splice(r.after_index-1,1);else old[r.after_index-1]=r.before;
  }
  assert.equal(old.length,f.before_count);return old;
}
export function projectFuture45PriorBib(path,input,{strict=false}={}){
  if (path === 'src/utils/bibliography.js') return beforeEcologyBibliography(input);
  if(path!=='src/utils/bibliographySupplement.js')return input;
  input=beforeEcologyBibliography(input);
  const f=future45.bibliography,hash=sha(input);
  if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact future45 bibliography successor');return input;}
  const current=input.toString('utf8'),suffix=f.append_text+'];\n';assert.ok(current.endsWith(suffix));
  let prev=current.slice(0,-suffix.length)+'];\n';
  for(const u of [...f.updates].reverse()){
    assert.equal(prev.split(u.new_text).length,2,u.key);prev=prev.replace(u.new_text,u.old_text);
  }
  assert.equal(sha(prev),f.before_sha256);return Buffer.isBuffer(input)?Buffer.from(prev):prev;
}

export function projectFuture45PriorEntry(entry){
  const update=future45.bibliography.updates.find(x=>x.key===entry.key);
  if(!update)return entry;
  const pageLinks={...entry.pageLinks};
  for(const [key,url] of Object.entries(update.added_pageLinks)){
    assert.ok(Object.hasOwn(pageLinks,key),key);
    assert.equal(pageLinks[key],url,key);
    delete pageLinks[key];
  }
  return {...entry,pageLinks};
}
