import { projectJournalPriorRows, projectJournalPriorRaw, projectJournalPriorBib, projectJournalPriorBibEntry } from './journalSourceHistory.mjs';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
const sha=x=>createHash('sha256').update(x).digest('hex');
const sorted=r=>Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]]));
const rowDigest=rows=>sha(JSON.stringify(rows.map(sorted)));
const digest='33c7bae6a4bb08e76675bdbc84d2c33dd1c7047ee74b1ba222b981c503138aa4';
const defaultRoot=fileURLToPath(new URL('../../',import.meta.url));
export function readNH29Audit(root=defaultRoot){
 const bytes=fs.readFileSync(path.join(root,'data/source_audits/twenty-ninth-source-additions-2026-12-27.json'));
 if(sha(bytes)!==digest)throw Error('Unexpected NH29 source fixture digest');
 const f=JSON.parse(bytes);
 if(f.tables.hostplants.rows.length!==2||f.tables.general_notes.rows.length!==27||f.bibliography.additions.length!==19)throw Error('Unexpected NH29 approved scope');
 return f;
}
// Exact read-only projections. Never derive or publish data from the historical view.
export function projectNH29PriorRows(input,table,{root=defaultRoot,strict=false}={}){
  input = projectJournalPriorRows(input,table, { root });
 const f=readNH29Audit(root).tables[table];
 if(!f?.rows.length)return input;
 const h=rowDigest(input);
 if(input.length===f.before_count&&h===f.before_rows_sha256)return input;
 if(input.length!==f.after_count||h!==f.after_rows_sha256){if(strict)throw Error('Unexpected NH29 row successor: '+table);return input;}
 const byId=new Map(input.map(r=>[r[f.id_key],r]));
 if(byId.size!==input.length||!f.rows.every(r=>isDeepStrictEqual(byId.get(r.id),r.after)))throw Error('Unexpected NH29 exact row evidence: '+table);
 const added=new Set(f.rows.map(r=>r.id));const prior=input.filter(r=>!added.has(r[f.id_key]));
 if(prior.length!==f.before_count||rowDigest(prior)!==f.before_rows_sha256)throw Error('Unexpected NH29 prior rows: '+table);
 return prior;
}
export function projectNH29PriorRaw(input,table,{root=defaultRoot,strict=false}={}){
  input = projectJournalPriorRaw(input,table, { root });
 const f=readNH29Audit(root).tables[table];
 if(!f?.rows.length)return input;
 const h=sha(input);
 if(h===f.before_sha256)return input;
 if(h!==f.after_sha256){if(strict)throw Error('Unexpected NH29 raw successor: '+table);return input;}
 const suffix=f.rows.map(r=>r.corrected_text).join('');
 const text=input.toString('utf8');
 if(!text.endsWith(suffix))throw Error('Unexpected NH29 append: '+table);
 const prior=text.slice(0,-suffix.length);
 if(sha(prior)!==f.before_sha256)throw Error('Unexpected NH29 prior bytes: '+table);
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectNH29PriorBib(file,input,{root=defaultRoot,strict=false}={}){
  input = projectJournalPriorBib(file,input, { root });
 const f=readNH29Audit(root).bibliography;
 if(file!==f.file)return input;
 const h=sha(input);if(h===f.before_sha256)return input;
 if(h!==f.after_sha256){if(strict)throw Error('Unexpected NH29 bibliography successor');return input;}
 const suffix=f.append_text+'];\n',text=input.toString('utf8');
 if(!text.endsWith(suffix))throw Error('Unexpected NH29 bibliography append');
 let prior=text.slice(0,-suffix.length)+'];\n';
 for(const p of [...f.patches].reverse()){
  if(prior.split(p.after_text).length!==2)throw Error('Unexpected exact NH29 bib patch '+p.key);
  prior=prior.replace(p.after_text,p.before_text);
 }
 if(sha(prior)!==f.before_sha256)throw Error('Unexpected NH29 prior bibliography bytes');
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectNH29PriorBibEntry(entry,{root=defaultRoot,strict=false}={}){
  entry = projectJournalPriorBibEntry(entry, { root });
 const p=readNH29Audit(root).bibliography.patches.find(x=>x.key===entry?.key);if(!p)return entry;
 if(isDeepStrictEqual(entry,p.before_entry))return entry;
 if(isDeepStrictEqual(entry,p.after_entry))return p.before_entry;
 if(strict)throw Error('Unexpected exact NH29 bibliographic entry '+p.key);
 return entry;
}
