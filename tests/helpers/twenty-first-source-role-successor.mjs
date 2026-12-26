import {projectSourceAdditionsPriorRaw,projectSourceAdditionsPriorRows} from './twenty-second-source-additions-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/twenty-first-source-role-refinement-2026-12-26.json',import.meta.url));
assert.equal(sha(bytes),'19d1678aefafcc394d59ebdc9ce6fd2ba5754b2829eb5b7a7c4c9afc9314a695');
export const sourceRoles=JSON.parse(bytes);
export function projectSourceRolesPriorRaw(input,table,{strict=false}={}){
 input=projectSourceAdditionsPriorRaw(input,table);
 const f=sourceRoles.tables[table];if(!f)return input;
 const hash=sha(input);if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact source-role successor');return input;}
 const lines=input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);assert.equal(lines.length,f.after_count+1);
 for(const r of f.rows){assert.equal(lines[r.after_index],r.corrected_text,r.id);lines[r.after_index]=r.original_text;}
 const previous=lines.join('');assert.equal(sha(previous),f.before_sha256);
 return Buffer.isBuffer(input)?Buffer.from(previous):previous;
}
export function projectSourceRolesPriorRows(input,table){
 input=projectSourceAdditionsPriorRows(input,table);
 const f=sourceRoles.tables[table];if(!f||input.length!==f.after_count)return input;
 const key='record_id',m=new Map(input.map(r=>[r[key],r]));
 if(!f.rows.every(r=>JSON.stringify(m.get(r.id))===JSON.stringify(r.after)))return input;
 assert.equal(m.size,f.after_count);const old=[...input];
 for(const r of f.rows){assert.equal(old[r.after_index-1][key],r.id);old[r.after_index-1]=r.before;}
 return old;
}
