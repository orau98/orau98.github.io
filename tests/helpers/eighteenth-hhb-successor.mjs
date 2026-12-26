import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {projectMenippusPriorRaw,projectMenippusPriorRows} from './nineteenth-menippus-successor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/eighteenth-hhb-roles-archive-2026-12-26.json',import.meta.url));
assert.equal(sha(bytes),'56a218942cb7a0841c784334dad3fa46972fed17d6a189ebf937d98a4035e4b4');
export const hhb=JSON.parse(bytes);
export function projectHHBPriorRaw(input,table,{strict=false}={}){
 input=projectMenippusPriorRaw(input,table);
 if(table!=='hostplants')return input;
 const hash=sha(input);
 if(hash!==hhb.after_host_sha256){if(strict)assert.equal(hash,hhb.after_host_sha256,'exact HHB successor');return input;}
 const lines=input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 assert.equal(lines.length,hhb.after_count+1);
 for(const c of hhb.changes.filter(x=>x.after)){assert.equal(lines[c.after_index],c.corrected_text,c.id);lines[c.after_index]=c.original_text;}
 for(const c of hhb.changes.filter(x=>!x.after).sort((a,b)=>a.original_line_index-b.original_line_index))lines.splice(c.original_line_index,0,c.original_text);
 const old=lines.join('');assert.equal(sha(old),hhb.base_host_sha256);
 return Buffer.isBuffer(input)?Buffer.from(old):old;
}
export function projectHHBPriorRows(input,table){
 input=projectMenippusPriorRows(input,table);
 if(table!=='hostplants'||input.length!==hhb.after_count)return input;
 const m=new Map(input.map(r=>[r.record_id,r]));
 if(!hhb.changes.every(c=>c.after?JSON.stringify(m.get(c.id))===JSON.stringify(c.after):!m.has(c.id)))return input;
 assert.equal(m.size,hhb.after_count);
 const old=[...input];
 for(const c of hhb.changes.filter(x=>x.after)){assert.equal(old[c.after_index-1].record_id,c.id);old[c.after_index-1]=c.before;}
 for(const c of hhb.changes.filter(x=>!x.after).sort((a,b)=>a.original_line_index-b.original_line_index))old.splice(c.original_line_index-1,0,c.before);
 assert.equal(old.length,hhb.before_count);return old;
}
