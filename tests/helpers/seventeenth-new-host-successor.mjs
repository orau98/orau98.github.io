import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {projectHHBPriorRaw,projectHHBPriorRows} from './eighteenth-hhb-successor.mjs';
import {projectMenippusPriorBib} from './nineteenth-menippus-successor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/seventeenth-source-new-hosts-2026-12-26.json',import.meta.url));
assert.equal(sha(bytes),'34dba17eff3a64aa7d9c8f7fd63e6aea7149bed206c1950f2f4508e713276b7a');
export const newHosts=JSON.parse(bytes);
export function projectNewHostPriorRaw(input,table,{strict=false}={}){
 input=projectHHBPriorRaw(input,table);
 const f=newHosts.tables[table];if(!f)return input;
 const hash=sha(input);
 if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact new-host successor');return input;}
 const lines=input.toString('utf8').match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 assert.equal(lines.length,f.after_count+1);
 for(const r of f.rows.filter(x=>x.before)){assert.equal(lines[r.after_index],r.corrected_text,r.id);lines[r.after_index]=r.original_text;}
 for(const r of f.rows.filter(x=>!x.before).sort((a,b)=>b.after_index-a.after_index)){assert.equal(lines[r.after_index],r.corrected_text,r.id);lines.splice(r.after_index,1);}
 const old=lines.join('');assert.equal(sha(old),f.before_sha256);
 return Buffer.isBuffer(input)?Buffer.from(old):old;
}
export function projectNewHostPriorRows(input,table){
 input=projectHHBPriorRows(input,table);
 const f=newHosts.tables[table];if(!f||input.length!==f.after_count)return input;
 const m=new Map(input.map(r=>[r.record_id,r]));
 if(!f.rows.every(r=>JSON.stringify(m.get(r.id))===JSON.stringify(r.after)))return input;
 assert.equal(m.size,f.after_count);
 const old=[...input];
 for(const r of f.rows.filter(x=>x.before)){assert.equal(old[r.after_index-1].record_id,r.id);old[r.after_index-1]=r.before;}
 for(const r of f.rows.filter(x=>!x.before).sort((a,b)=>b.after_index-a.after_index)){assert.equal(old[r.after_index-1].record_id,r.id);old.splice(r.after_index-1,1);}
 assert.equal(old.length,f.before_count);
 return old;
}
export function projectNewHostPriorBib(path,input,{strict=false}={}){
 input=projectMenippusPriorBib(path,input);
 if(path!=='src/utils/bibliographySupplement.js')return input;
 const hash=sha(input),f=newHosts.bibliography;
 if(hash!==f.after_sha256){if(strict)assert.equal(hash,f.after_sha256,'exact new-host bibliography successor');return input;}
 const text=input.toString('utf8');
 const added=Object.values(newHosts.sources).map(s=>'  '+JSON.stringify(s,null,2).replaceAll('\n','\n  ')+',\n').join('');
 assert(text.endsWith(added+'];\n'));
 const prior=text.slice(0,-added.length-3)+'];\n';assert.equal(sha(prior),f.before_sha256);
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
