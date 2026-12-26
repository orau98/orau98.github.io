import { projectJournalPriorRows, projectJournalPriorRaw, projectJournalPriorBib, projectJournalPriorBibEntry } from './journalSourceHistory.mjs';
import {projectRole15PriorRows,projectRole15PriorRaw} from './role15History.mjs';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';

const sha = x => createHash('sha256').update(x).digest('hex');
const rowDigest=rows=>sha(JSON.stringify(rows.map(row=>Object.fromEntries(Object.keys(row).sort().map(k=>[k,row[k]])))));
const expected = 'c988c71f624bf8195f227b23cd4fc83d1bebaccc2ebd074ff9d593aaf11705f8';
const defaultRoot = fileURLToPath(new URL('../../', import.meta.url));
export function readLaterSourceAudit(root = defaultRoot) {
  const bytes=fs.readFileSync(path.join(root,'data/source_audits/twenty-seventh-source-additions-2026-12-27.json'));
  if (sha(bytes)!==expected) throw new Error('Unexpected later source audit digest');
  return JSON.parse(bytes);
}
// The only reversible postimages are this exact approved additive cohort.
// Historical projection is read-only; no projected data are used for publication.
export function projectLaterPriorRows(input,table,{root=defaultRoot,strict=false}={}) {
  input = projectJournalPriorRows(input,table, { root });
  input=projectRole15PriorRows(input,table,{root,strict:false});
  const f=readLaterSourceAudit(root).tables[table];
  if(!f?.rows.length)return input;
  const byId=new Map(input.map(r=>[r[f.id_key],r]));
  const present=f.rows.filter(r=>byId.has(r.id));
  if(!present.length){
    if(!strict || (input.length===f.before_count && rowDigest(input)===f.before_rows_sha256))return input;
    throw new Error('Unexpected prior row bytes: '+table);
  }
  const exact=byId.size===input.length && input.length===f.after_count &&
    f.rows.every(r=>isDeepStrictEqual(byId.get(r.id),r.after));
  if(!exact){if(strict)throw new Error('Unexpected reviewed '+(table==='hostplants'?'host':'note')+' later source successor: '+table);return input;}
  const added=new Set(f.rows.map(r=>r.id));
  const prior=input.filter(row=>!added.has(row[f.id_key]));
  if(rowDigest(prior)!==f.before_rows_sha256){if(strict)throw new Error('Unexpected earlier source rows: '+table);return input;}
  return prior;
}
export function projectLaterPriorRaw(input,table,{root=defaultRoot,strict=false}={}) {
  input = projectJournalPriorRaw(input,table, { root });
  input=projectRole15PriorRaw(input,table,{root,strict:false});
  const f=readLaterSourceAudit(root).tables[table];
  if(!f?.rows.length)return input;
  const hash=sha(input);
  if(hash===f.before_sha256)return input;
  if(hash!==f.after_sha256){if(strict)throw new Error('Unexpected exact later source successor: '+table);return input;}
  const suffix=f.rows.map(r=>r.corrected_text).join('');
  const text=input.toString('utf8');
  if(!text.endsWith(suffix))throw new Error('Unexpected appended source rows: '+table);
  const prev=text.slice(0,-suffix.length);
  if(sha(prev)!==f.before_sha256)throw new Error('Unexpected historical source bytes: '+table);
  return Buffer.isBuffer(input)?Buffer.from(prev):prev;
}
export function projectLaterPriorBib(file,input,{root=defaultRoot,strict=false}={}) {
  input = projectJournalPriorBib(file,input, { root });
  const f=readLaterSourceAudit(root).bibliography;
  if(file!==f.file)return input;
  const hash=sha(input);
  if(hash===f.before_sha256)return input;
  if(hash!==f.after_sha256){if(strict)throw new Error('Unexpected later bibliography successor');return input;}
  const suffix=f.append_text+'];\n';
  const text=input.toString('utf8');
  if(!text.endsWith(suffix))throw new Error('Unexpected later bibliography appendix');
  let prev=text.slice(0,-suffix.length)+'];\n';
  for(const p of [...f.patches].reverse()){
    if(prev.split(p.after_text).length!==2)throw new Error('Unexpected reviewed bibliography entry: '+p.key);
    prev=prev.replace(p.after_text,p.before_text);
  }
  if(sha(prev)!==f.before_sha256)throw new Error('Unexpected earlier bibliography bytes');
  return Buffer.isBuffer(input)?Buffer.from(prev):prev;
}
export function projectLaterPriorBibEntry(entry,{root=defaultRoot}={}) {
  entry = projectJournalPriorBibEntry(entry, { root });
  const p=readLaterSourceAudit(root).bibliography.patches.find(x=>x.key===entry?.key);
  if(!p)return entry;
  if(isDeepStrictEqual(entry,p.before_entry))return entry;
  if(!isDeepStrictEqual(entry,p.after_entry))throw new Error('Unexpected reviewed bibliography entry: '+p.key);
  return p.before_entry;
}
