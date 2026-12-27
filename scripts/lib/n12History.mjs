import {projectN8PriorRows,projectN8PriorRaw,projectN8PriorBib,projectN8PriorBibEntry} from './n8NextHistory.mjs';
import {projectH8PriorRows,projectH8PriorRaw} from './h8History.mjs';
import {projectStructural7PriorRows,projectStructural7PriorRaw} from './structural7History.mjs';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
const sha=x=>createHash('sha256').update(x).digest('hex');
const sorted=r=>Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]]));
const rowDigest=rows=>sha(JSON.stringify(rows.map(sorted)));
const digest='aa224bd624f6c6e6c05d334f4c74d08b17dd8341b88a77fef1e18a1902db52ab';
const defaultRoot=fileURLToPath(new URL('../../',import.meta.url));
export function readN12Audit(root=defaultRoot){
 const bytes=fs.readFileSync(path.join(root,'data/source_audits/thirtieth-source-additions-2026-12-27.json'));
 if(sha(bytes)!==digest)throw Error('Unexpected N12 source fixture digest');
 const f=JSON.parse(bytes);
 if(f.tables.insects.rows.length!==2||f.tables.hostplants.rows.length!==0||f.tables.general_notes.rows.length!==12||f.bibliography.additions.length!==8||f.bibliography.patches.length!==3)throw Error('Unexpected N12 approved scope');
 return f;
}
// Exact read-only projections. Never derive or publish data from the historical view.
export function projectN12PriorRows(input,table,{root=defaultRoot,strict=false}={}){
 input=projectN8PriorRows(input,table,{root,strict:false});
 input=projectH8PriorRows(input,table,{root,strict:false});
 input=projectStructural7PriorRows(input,table,{root,strict:false});
 const f=readN12Audit(root).tables[table];
 if(!f?.rows.length)return input;
 const h=rowDigest(input);
 if(input.length===f.before_count&&h===f.before_rows_sha256)return input;
 if(input.length!==f.after_count||h!==f.after_rows_sha256){if(strict)throw Error('Unexpected N12 row successor: '+table);return input;}
 const byId=new Map(input.map(r=>[r[f.id_key],r]));
 if(byId.size!==input.length||!f.rows.every(r=>isDeepStrictEqual(byId.get(r.id),r.after)))throw Error('Unexpected N12 exact row evidence: '+table);
 const added=new Set(f.rows.filter(r=>r.before===null).map(r=>r.id));
 const replaced=new Map(f.rows.filter(r=>r.before!==null).map(r=>[r.id,r.before]));
 const prior=input.filter(r=>!added.has(r[f.id_key])).map(r=>replaced.get(r[f.id_key])??r);
 if(prior.length!==f.before_count||rowDigest(prior)!==f.before_rows_sha256)throw Error('Unexpected N12 prior rows: '+table);
 return prior;
}
export function projectN12PriorRaw(input,table,{root=defaultRoot,strict=false}={}){
 input=projectN8PriorRaw(input,table,{root,strict:false});
 input=projectH8PriorRaw(input,table,{root,strict:false});
 input=projectStructural7PriorRaw(input,table,{root,strict:false});
 const f=readN12Audit(root).tables[table];
 if(!f?.rows.length)return input;
 const h=sha(input);
 if(h===f.before_sha256)return input;
 if(h!==f.after_sha256){if(strict)throw Error('Unexpected N12 raw successor: '+table);return input;}
 const suffix=f.rows.filter(r=>r.before===null).map(r=>r.corrected_text).join('');
 const text=input.toString('utf8');
 if(suffix&&!text.endsWith(suffix))throw Error('Unexpected N12 append: '+table);
 let prior=suffix?text.slice(0,-suffix.length):text;
 for(const r of f.rows.filter(r=>r.before!==null)){
  if(prior.split(r.corrected_text).length!==2)throw Error('Unexpected N12 exact replacement: '+r.id);
  prior=prior.replace(r.corrected_text,r.original_text);
 }
 if(sha(prior)!==f.before_sha256)throw Error('Unexpected N12 prior bytes: '+table);
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectN12PriorBib(file,input,{root=defaultRoot,strict=false}={}){
 input=projectN8PriorBib(file,input,{root,strict:false});
 const f=readN12Audit(root).bibliography;
 if(file!==f.file)return input;
 const h=sha(input);if(h===f.before_sha256)return input;
 if(h!==f.after_sha256){if(strict)throw Error('Unexpected N12 bibliography successor');return input;}
 const suffix=f.append_text+'];\n',text=input.toString('utf8');
 if(!text.endsWith(suffix))throw Error('Unexpected N12 bibliography append');
 let prior=text.slice(0,-suffix.length)+'];\n';
 for(const p of [...f.patches].reverse()){
  if(prior.split(p.after_text).length!==2)throw Error('Unexpected exact N12 bib patch '+p.key);
  prior=prior.replace(p.after_text,p.before_text);
 }
 if(sha(prior)!==f.before_sha256)throw Error('Unexpected N12 prior bibliography bytes');
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectN12PriorBibEntry(entry,{root=defaultRoot,strict=false}={}){
 entry=projectN8PriorBibEntry(entry,{root,strict:false});
 const p=readN12Audit(root).bibliography.patches.find(x=>x.key===entry?.key);if(!p)return entry;
 if(isDeepStrictEqual(entry,p.before_entry))return entry;
 if(isDeepStrictEqual(entry,p.after_entry))return p.before_entry;
 if(strict)throw Error('Unexpected exact N12 bibliographic entry '+p.key);
 return entry;
}
