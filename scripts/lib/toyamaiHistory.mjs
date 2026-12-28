import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';

const ROOT=fileURLToPath(new URL('../../',import.meta.url));
const digest='11fc99680e7720fa925798024a022610c217a667abf02148dc72de4efdfc0ec4';
const sha=x=>createHash('sha256').update(x).digest('hex');
const sort=r=>Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]]));
const rowSha=r=>sha(JSON.stringify(sort(r)));
const rowsSha=rows=>sha(JSON.stringify(rows.map(sort)));
const req=(condition,message)=>{if(!condition)throw new Error('Toyamai retirement: '+message);};
export function readToyamaiAudit(root=ROOT){
 const bytes=fs.readFileSync(path.join(root,'data/source_audits/toyamai-retirement-2026-12-27.json'));
 req(sha(bytes)===digest,'archive digest');
 const f=JSON.parse(bytes);
 req(f.old.before.insect_id==='species-21798'&&f.old.after===null&&f.target.before.insect_id==='species-10084','exact owners');
 req(f.old.H.length===0&&f.old.N.length===0&&f.target.H.length===1&&f.target.N.length===2,'owner evidence');
 req(isDeepStrictEqual(f.target.after,{...f.target.before,synonyms:f.old.before.scientific_name}),'one synonym field only');
 req(rowSha(f.old.before)===f.old.sha_before&&rowSha(f.target.before)===f.target.sha_before&&rowSha(f.target.after)===f.target.sha_after,'row digests');
 req(f.routes.length===6&&new Set(f.routes.map(r=>r.route)).size===6&&f.routes.every(r=>r.before.http===200&&!f.probe404.includes(r.route)),'six observed routes');
 req(f.raw_table.proposed_count===f.raw_table.before_count-1,'one retirement');
 return f;
}
// Exact inverse for historical tests, not a production data transform.
export function projectToyamaiPriorRaw(input,table,{root=ROOT,strict=false}={}){
 if(table!=='insects')return input;
 const h=sha(input);
 if(h==='45e3494e53a6227e416b0d63e1c3bb19e3f8b4ca1606bc4d0a47cc0539941f3f')return input;
 if(h!=='014c86e93b19176adefe32537564b8dc91628cc145a557e725cf4815785fdb53'){
  if(strict)throw Error('Unexpected Toyamai raw successor');return input;
 }
 const f=readToyamaiAudit(root), lines=input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 req(lines.length===f.raw_table.proposed_count+1&&lines[f.target.original_index]===f.target.proposed_line,'exact target bytes');
 lines[f.target.original_index]=f.target.original_line;
 lines.splice(f.old.original_index,0,f.old.original_line);
 const prior=lines.join('');
 req(sha(prior)===f.raw_table.before_sha256,'inverse raw digest');
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectToyamaiPriorRows(rows,table,{root=ROOT,strict=false}={}){
 if(table!=='insects')return rows;
 // Do not require the successor archive in older isolated historical test fixtures.
 if(rows.length!==10072&&rows.length!==10073){
  if(strict)throw Error('Unexpected Toyamai row count');return rows;
 }
 if(!fs.existsSync(path.join(root,'data/source_audits/toyamai-retirement-2026-12-27.json'))){
  if(strict)throw Error('Missing Toyamai archive');return rows;
 }
 const f=readToyamaiAudit(root), h=rowsSha(rows);
 if(h===f.raw_table.before_rows_sha256)return rows;
 if(h!==f.raw_table.proposed_rows_sha256){
  if(strict)throw Error('Unexpected Toyamai row successor');return rows;
 }
 const prior=[...rows];
 req(isDeepStrictEqual(prior[f.target.original_index-1],f.target.after),'exact current owner');
 prior[f.target.original_index-1]=f.target.before;
 prior.splice(f.old.original_index-1,0,f.old.before);
 req(rowsSha(prior)===f.raw_table.before_rows_sha256,'inverse row digest');
 return prior;
}
