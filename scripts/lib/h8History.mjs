import { projectJournalPriorRaw, projectJournalPriorRows } from './journalSourceHistory.mjs';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';

const defaultRoot=fileURLToPath(new URL('../../',import.meta.url));
const sha=x=>createHash('sha256').update(x).digest('hex');
const sorted=r=>Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]]));
const rowDigest=rows=>sha(JSON.stringify(rows.map(sorted)));
const digest='9d2f961c0fe4dd52ed7f5d3ca6e79e863e290d1627c017963a5d80fa8ff62f2e';
export function readH8Audit(root=defaultRoot){
 const bytes=fs.readFileSync(path.join(root,'data/source_audits/eight-source-corrections-next.json'));
 if(sha(bytes)!==digest)throw Error('Unexpected H8 audit digest');
 const f=JSON.parse(bytes),h=f.tables.hostplants;
 if(h.before_count!==21911||h.after_count!==21911||h.rows.length!==8||new Set(h.rows.map(r=>r.id)).size!==8||h.rows.filter(r=>r.after_role==='collection'&&r.before_role==='host').length!==4)throw Error('Unexpected H8 approved scope');
 return f;
}
// Historical test projections only. Production always uses the exact corrected rows.
export function projectH8PriorRaw(input,table,{root=defaultRoot,strict=false}={}){
 if(table!=='hostplants')return input;
 input = projectJournalPriorRaw(input,table, { root });
 const f=readH8Audit(root).tables.hostplants,h=sha(input);
 if(h===f.before_sha256)return input;
 if(h!==f.after_sha256){if(strict)throw Error('Unexpected H8 exact raw successor');return input;}
 let prior=input.toString('utf8');
 for(const r of f.rows){
  if(prior.split(r.corrected_text).length!==2)throw Error('Unexpected H8 exact replacement '+r.id);
  prior=prior.replace(r.corrected_text,r.original_text);
 }
 if(sha(prior)!==f.before_sha256)throw Error('Unexpected H8 prior bytes');
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectH8PriorRows(input,table,{root=defaultRoot,strict=false}={}){
 if(table!=='hostplants')return input;
 input = projectJournalPriorRows(input,table, { root });
 const f=readH8Audit(root).tables.hostplants,h=rowDigest(input);
 if(input.length===f.before_count&&h===f.before_rows_sha256)return input;
 if(input.length!==f.after_count||h!==f.after_rows_sha256){if(strict)throw Error('Unexpected H8 exact row successor');return input;}
 const byId=new Map(input.map(r=>[r.record_id,r]));
 if(byId.size!==input.length||!f.rows.every(r=>isDeepStrictEqual(byId.get(r.id),r.after)&&input[r.after_index-1]?.record_id===r.id))throw Error('Unexpected H8 exact row evidence');
 const replacements=new Map(f.rows.map(r=>[r.id,r.before]));
 const prior=input.map(r=>replacements.get(r.record_id)??r);
 if(prior.length!==f.before_count||rowDigest(prior)!==f.before_rows_sha256)throw Error('Unexpected H8 prior row digest');
 return prior;
}
