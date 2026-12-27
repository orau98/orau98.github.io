import { projectJournalPriorRaw, projectJournalPriorRows, projectJournalPriorBib, projectJournalPriorBibEntry } from './journalSourceHistory.mjs';
// Future N7+1 exact successor projection. Copy into scripts/lib/n8NextHistory.mjs
// only when actual parent re-pinned and exact fixture sealed; update constant digest.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
const defaultRoot=fileURLToPath(new URL('../../',import.meta.url));
const digest='49c6c36c5af78f82baca0744a7b372c33619add7edd9dc94c7f91d0a1bd73c8f';
const sha=x=>createHash('sha256').update(x).digest('hex');
const sorted=x=>Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]]));
const rowSha=x=>sha(JSON.stringify(sorted(x)));
const rowsSha=x=>sha(JSON.stringify(x.map(sorted)));
const pathName='data/source_audits/n8-next-source-actions.json';
const order=['N2','N20406','N2349','N4'];
function need(ok,msg){if(!ok)throw Error(msg);}
export function readN8Audit(root=defaultRoot){
 const raw=fs.readFileSync(path.join(root,pathName));need(sha(raw)===digest,'Unexpected N8 fixture digest');
 const f=JSON.parse(raw); validate(f);return f;
}
function validate(f){
 need(isDeepStrictEqual(f.order,order)&&f.steps.length===4&&f.added===7&&f.replaced===1,'Unexpected N8 scope');
 const all=f.steps.flatMap(s=>s.N.rows);need(all.length===8&&new Set(all.map(r=>r.id)).size===8,'Unexpected N8 IDs');
 need(all.filter(r=>r.before===null).length===7&&all.filter(r=>r.before!==null).length===1,'Unexpected N8 action counts');
 for(const r of all){
  need(rowSha(r.after)===(r.afterSha||r.after_sha),'N8 exact postimage '+r.id);
  if(r.before)need(rowSha(r.before)===r.beforeSha&&Object.keys(r.before).filter(k=>r.before[k]!==r.after[k]).join()==='content','N8 exact replacement '+r.id);
 }
 let n=f.before.N,b=f.before.B,rh=f.before.rowDigest,c=f.before.count;
 for(let i=0;i<4;i++){
  const s=f.steps[i];need(s.action===order[i]&&s.N.before_sha256===n&&s.bibliography.before_sha256===b&&s.N.before_rows_sha256===rh&&s.N.before_count===c,'Unexpected N8 step boundary');
  n=s.N.after_sha256;b=s.bibliography.after_sha256;rh=s.N.after_rows_sha256;c=s.N.after_count;
 }
 need(n===f.after.N&&b===f.after.B&&rh===f.after.rowDigest&&c===f.after.count,'Unexpected N8 final boundary');
 return f;
}
function getAudit(root,audit){if(audit){need(sha(JSON.stringify(audit,null,2)+'\n')===digest,'Unexpected supplied N8 fixture digest');return validate(audit);}return readN8Audit(root);}
function lastMatching(f,selector,hash,strict){
 const i=f.steps.findLastIndex(s=>selector(s)===hash);
 if(i<0&&strict)throw Error('Unexpected N8 successor hash');
 return i;
}
export function projectN8PriorRaw(input,table,{root=defaultRoot,strict=false,audit}={}){
 if(table!=='general_notes')return input;
 input = projectJournalPriorRaw(input,table, { root });
 const f=getAudit(root,audit),h=sha(input);if(h===f.before.N)return input;
 const idx=lastMatching(f,s=>s.N.after_sha256,h,strict);if(idx<0)return input;
 let text=input.toString('utf8');
 for(let i=idx;i>=0;i--){
  const s=f.steps[i].N;need(sha(text)===s.after_sha256,'N8 successor raw mismatch');
  const suffix=s.rows.filter(r=>r.before===null).map(r=>r.corrected_text).join('');
  if(suffix){need(text.endsWith(suffix),'N8 suffix mismatch');text=text.slice(0,-suffix.length);}
  for(const r of s.rows.filter(r=>r.before!==null)){
   need(text.split(r.corrected_text).length===2,'N8 exact replacement '+r.id);text=text.replace(r.corrected_text,r.original_text);
  }
  need(sha(text)===s.before_sha256,'N8 prior bytes mismatch');
 }
 need(sha(text)===f.before.N,'N8 original bytes mismatch');return Buffer.isBuffer(input)?Buffer.from(text):text;
}
export function projectN8PriorRows(input,table,{root=defaultRoot,strict=false,audit}={}){
 if(table!=='general_notes')return input;
 input = projectJournalPriorRows(input,table, { root });
 const f=getAudit(root,audit),h=rowsSha(input);if(h===f.before.rowDigest&&input.length===f.before.count)return input;
 const idx=lastMatching(f,s=>s.N.after_rows_sha256,h,strict);if(idx<0)return input;
 let rows=input;
 for(let i=idx;i>=0;i--){
  const s=f.steps[i].N;need(rows.length===s.after_count&&rowsSha(rows)===s.after_rows_sha256,'N8 successor rows mismatch');
  const index=new Map(rows.map(r=>[r.record_id,r]));need(index.size===rows.length&&s.rows.every(r=>isDeepStrictEqual(index.get(r.id),r.after)),'N8 row exact evidence mismatch');
  const add=new Set(s.rows.filter(r=>r.before===null).map(r=>r.id));const replace=new Map(s.rows.filter(r=>r.before!==null).map(r=>[r.id,r.before]));
  rows=rows.filter(r=>!add.has(r.record_id)).map(r=>replace.get(r.record_id)||r);
  need(rows.length===s.before_count&&rowsSha(rows)===s.before_rows_sha256,'N8 prior rows mismatch');
 }
 return rows;
}
export function projectN8PriorBib(file,input,{root=defaultRoot,strict=false,audit}={}){
 if(file!=='src/utils/bibliographySupplement.js')return input;
 input = projectJournalPriorBib(file,input, { root });
 const f=getAudit(root,audit),h=sha(input);if(h===f.before.B)return input;
 const idx=lastMatching(f,s=>s.bibliography.after_sha256,h,strict);if(idx<0)return input;
 let text=input.toString('utf8');
 for(let i=idx;i>=0;i--){
  const s=f.steps[i].bibliography;need(sha(text)===s.after_sha256,'N8 bib successor mismatch');
  for(const a of [...s.additions].reverse()){
   const suffix=a.append_text+'];\n';need(text.endsWith(suffix),'N8 bib append mismatch');text=text.slice(0,-suffix.length)+'];\n';
  }
  for(const p of [...s.patches].reverse()){
   need(text.split(p.after_text).length===2,'N8 bib patch mismatch '+p.key);text=text.replace(p.after_text,p.before_text);
  }
  need(sha(text)===s.before_sha256,'N8 bib prior bytes mismatch');
 }
 return Buffer.isBuffer(input)?Buffer.from(text):text;
}
export function projectN8PriorBibEntry(entry,{root=defaultRoot,strict=false,audit}={}){
 entry = projectJournalPriorBibEntry(entry, { root });
 const f=getAudit(root,audit);let out=entry;
 for(const step of [...f.steps].reverse()){
  const p=step.bibliography.patches.find(p=>p.key===out?.key);if(!p)continue;
  if(isDeepStrictEqual(out,p.before))continue;
  if(isDeepStrictEqual(out,p.after)){out=p.before;continue;}
  if(strict)throw Error('Unexpected N8 patched entry '+p.key);
 }
 return out;
}

