import {projectI4PriorRaw,projectI4PriorRows} from './i4History.mjs';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const defaultRoot=fileURLToPath(new URL('../../',import.meta.url));
const sha=x=>createHash('sha256').update(x).digest('hex');
const rowDigest=rs=>sha(JSON.stringify(rs.map(r=>Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]])))));
const digest='26319a2fed601c4ae38cca1229f55870661175775272f04d2894b398d89c17e4';
export function readStructural7Audit(root=defaultRoot){
 const bytes=fs.readFileSync(path.join(root,'data/source_audits/structural7-draft-2026-12-27.json'));
 if(sha(bytes)!==digest)throw Error('Unexpected structural7 archive digest');
 const f=JSON.parse(bytes);
 if(f.pairs.length!==7||f.redirects.length!==23||f.aliasMatrix.length!==14||f.table.retired.length!==7)throw Error('Unexpected structural7 scope');
 return f;
}
// Historical test projection only; production always uses the seven-row retirement.
export function projectStructural7PriorRaw(input,table,{root=defaultRoot,strict=false}={}){
 input=projectI4PriorRaw(input,table,{root,strict:false});
 if(table!=='insects')return input;
 const f=readStructural7Audit(root).table,h=sha(input);
 if(h===f.before_sha256)return input;
 if(h!==f.after_sha256){if(strict)throw Error('Unexpected structural7 exact raw successor');return input;}
 const lines=input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 if(lines.length!==f.after_count+1)throw Error('Unexpected structural7 line count');
 for(const x of f.retired)lines.splice(x.original_index,0,x.original_text);
 const prior=lines.join('');
 if(sha(prior)!==f.before_sha256)throw Error('Unexpected structural7 prior bytes');
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectStructural7PriorRows(input,table,{root=defaultRoot,strict=false}={}){
 input=projectI4PriorRows(input,table,{root,strict:false});
 if(table!=='insects')return input;
 const f=readStructural7Audit(root).table,h=rowDigest(input);
 if(input.length===f.before_count&&h===f.before_rows_sha256)return input;
 if(input.length!==f.after_count||h!==f.after_rows_sha256){if(strict)throw Error('Unexpected structural7 exact row successor');return input;}
 const prior=[...input];
 for(const x of f.retired)prior.splice(x.original_index-1,0,x.before);
 if(rowDigest(prior)!==f.before_rows_sha256)throw Error('Unexpected structural7 prior rows');
 return prior;
}
export function assertStructural7CurrentOwners(rows,root=defaultRoot){
 const f=readStructural7Audit(root),byId=new Map(rows.map(r=>[r.insect_id,r]));
 if(byId.size!==rows.length)throw Error('Duplicate current insect ID');
 for(const p of f.pairs){
  if(byId.has(p.old.before.row.insect_id)||!isDeepStrictEqual(byId.get(p.canonical.before.row.insect_id),p.canonical.before.row))throw Error('Unexpected structural7 owner state');
 }
}
