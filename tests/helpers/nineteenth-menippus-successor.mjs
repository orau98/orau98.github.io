import {projectSourceAdditionsPriorBib} from './twenty-second-source-additions-successor.mjs';
import {projectTakizawaPriorRaw,projectTakizawaPriorRows} from './twentieth-takizawa-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/nineteenth-menippus-kato-2026-12-26.json',import.meta.url));
assert.equal(sha(bytes),'ec01f0107c95140273e61d32a5af49a2ca6bb57b9950484197c69108618081e3');
export const menippus=JSON.parse(bytes);
export function projectMenippusPriorRaw(input,table,{strict=false}={}){
 input=projectTakizawaPriorRaw(input,table);
 const f=menippus.tables[table];if(!f)return input;
 const hash=sha(input);if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact Menippus/Kato successor');return input;}
 const lines=input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);assert.equal(lines.length,f.after_count+1);
 for(const r of f.rows.filter(x=>x.before)){assert.equal(lines[r.after_index],r.corrected_text,r.id);lines[r.after_index]=r.original_text;}
 for(const r of f.rows.filter(x=>!x.before).sort((a,b)=>b.after_index-a.after_index)){assert.equal(lines[r.after_index],r.corrected_text,r.id);lines.splice(r.after_index,1);}
 const old=lines.join('');assert.equal(sha(old),f.before_sha256);return Buffer.isBuffer(input)?Buffer.from(old):old;
}
export function projectMenippusPriorRows(input,table){
 input=projectTakizawaPriorRows(input,table);
 const f=menippus.tables[table];if(!f||input.length!==f.after_count)return input;
 const key=table==='insects'?'insect_id':'record_id',m=new Map(input.map(r=>[r[key],r]));
 if(!f.rows.every(r=>JSON.stringify(m.get(r.id))===JSON.stringify(r.after)))return input;
 assert.equal(m.size,f.after_count);const old=[...input];
 for(const r of f.rows.filter(x=>x.before)){assert.equal(old[r.after_index-1][key],r.id);old[r.after_index-1]=r.before;}
 for(const r of f.rows.filter(x=>!x.before).sort((a,b)=>b.after_index-a.after_index)){assert.equal(old[r.after_index-1][key],r.id);old.splice(r.after_index-1,1);}
 assert.equal(old.length,f.before_count);return old;
}
export function projectMenippusPriorBib(path,input,{strict=false}={}){
 input=projectSourceAdditionsPriorBib(path,input);
 if(path!=='src/utils/bibliographySupplement.js')return input;
 const f=menippus.bibliography,hash=sha(input);if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact Menippus/Kato bibliography successor');return input;}
 const text=input.toString('utf8'),added=Object.values(menippus.sources).map(s=>'  '+JSON.stringify(s,null,2).replaceAll('\n','\n  ')+',\n').join('');assert(text.endsWith(added+'];\n'));
 const prior=text.slice(0,-added.length-3)+'];\n';assert.equal(sha(prior),f.before_sha256);return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
