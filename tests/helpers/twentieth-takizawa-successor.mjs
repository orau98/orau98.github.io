import {projectSourceRolesPriorRaw,projectSourceRolesPriorRows} from './twenty-first-source-role-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/twentieth-takizawa-hhb-roles-2026-12-26.json',import.meta.url));
assert.equal(sha(bytes),'078a1062250390a348790e716fa41bb19fe8209e108b1d52d323423a79201211');
export const takizawa=JSON.parse(bytes);
export function projectTakizawaPriorRaw(input,table,{strict=false}={}){
 input=projectSourceRolesPriorRaw(input,table);
 const f=takizawa.tables[table];if(!f)return input;
 const hash=sha(input);if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact Takizawa/HHB successor');return input;}
 const lines=input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);assert.equal(lines.length,f.after_count+1);
 for(const r of f.rows.filter(x=>x.before&&x.after)){assert.equal(lines[r.after_index],r.corrected_text,r.id);lines[r.after_index]=r.original_text;}
 for(const r of f.rows.filter(x=>!x.before).sort((a,b)=>b.after_index-a.after_index)){assert.equal(lines[r.after_index],r.corrected_text,r.id);lines.splice(r.after_index,1);}
 for(const r of f.rows.filter(x=>!x.after).sort((a,b)=>a.original_line_index-b.original_line_index))lines.splice(r.original_line_index,0,r.original_text);
 const old=lines.join('');assert.equal(sha(old),f.before_sha256);return Buffer.isBuffer(input)?Buffer.from(old):old;
}
export function projectTakizawaPriorRows(input,table){
 input=projectSourceRolesPriorRows(input,table);
 const f=takizawa.tables[table];if(!f||input.length!==f.after_count)return input;
 const key=table==='insects'?'insect_id':'record_id',m=new Map(input.map(r=>[r[key],r]));
 if(!f.rows.every(r=>r.after?JSON.stringify(m.get(r.id))===JSON.stringify(r.after):!m.has(r.id)))return input;
 assert.equal(m.size,f.after_count);const old=[...input];
 for(const r of f.rows.filter(x=>x.before&&x.after)){assert.equal(old[r.after_index-1][key],r.id);old[r.after_index-1]=r.before;}
 for(const r of f.rows.filter(x=>!x.before).sort((a,b)=>b.after_index-a.after_index)){assert.equal(old[r.after_index-1][key],r.id);old.splice(r.after_index-1,1);}
 for(const r of f.rows.filter(x=>!x.after).sort((a,b)=>a.original_line_index-b.original_line_index))old.splice(r.original_line_index-1,0,r.before);
 assert.equal(old.length,f.before_count);return old;
}
