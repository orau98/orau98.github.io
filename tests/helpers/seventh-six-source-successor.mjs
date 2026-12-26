import {projectPlantSpecimenRead} from './plantNonblank97History.mjs';
import {projectHistoricalInstagramRolloverRead} from './instagram-rollover-successor.mjs';
import {projectTwelfthPriorRaw} from './twelfth-taxonomy-successor.mjs';
import {projectEleventhPriorRaw} from './eleventh-author-parentheses-successor.mjs';
import {projectTenthPriorRaw,projectTenthPriorNoteMap} from './tenth-butterfly-note-successor.mjs';
import {projectEighthPriorRaw,projectEighthPriorHostRows,projectEighthPriorBibliography} from './eighth-nine-page-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
export const shaSeventh=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/seventh-six-source-corrections-2026-12-26.json',import.meta.url));
assert.equal(shaSeventh(bytes),'724070e4755fa9ba244d2c559bb8ac484600c20f25efa9e7944dfe31d2f60b51');
export const seventh=JSON.parse(bytes);
export function projectSeventhPriorRaw(input,table,{strict=false}={}){
 input=projectEighthPriorRaw(projectTenthPriorRaw(projectEleventhPriorRaw(projectTwelfthPriorRaw(input,table),table),table),table);
 const f=seventh.tables[table];assert(f,table);
 const raw=input.toString('utf8'),hash=shaSeventh(raw);
 if(hash!==f.after_sha256){
  if(strict)assert.equal(hash,f.after_sha256,'exact seventh-source successor '+table);
  return input;
 }
 const lines=raw.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 assert.equal(lines.length,f.after_count+1);
 for(const c of f.changes.filter(c=>c.after!==null)){
  assert.equal(lines[c.after_index],c.corrected_text,c.id);lines[c.after_index]=c.original_text;
 }
 for(const c of f.changes.filter(c=>c.after===null).sort((a,b)=>a.original_index-b.original_index)){
  assert(!raw.includes(c.id),c.id);lines.splice(c.original_index,0,c.original_text);
 }
 const prior=lines.join('');assert.equal(shaSeventh(prior),f.before_sha256,table);
 return Buffer.isBuffer(input)?Buffer.from(prior):prior;
}
export function projectSeventhHistoricRead(path,input){
 input=projectPlantSpecimenRead(path,input);
 const m=path.match(/(?:^|\/)(insects|hostplants|general_notes)\.csv$/);
 return m?projectSeventhPriorRaw(input,m[1]):projectEighthPriorBibliography(path,projectHistoricalInstagramRolloverRead(path,input));
}
export function projectSeventhPriorHostRows(input){
 input=projectEighthPriorHostRows(input);
 const f=seventh.tables.hostplants,update=f.changes.find(c=>c.after!==null),archive=f.changes.find(c=>c.after===null);
 const i=input.findIndex(r=>r.record_id===update.id),a=input.findIndex(r=>r.record_id===archive.id);
 if(i<0||a>=0)return input;
 if(input.length!==f.after_count)return input;
 assert.deepEqual(input[i],update.after);
 const prior=[...input];prior[i]=update.before;prior.splice(archive.original_index-1,0,archive.before);
 assert.equal(prior.length,f.before_count);return prior;
}
export function projectSeventhPriorNoteMap(input){
 const f=seventh.tables.general_notes,m=projectTenthPriorNoteMap(input);
 const found=f.changes.every(c=>m.has(c.id)&&JSON.stringify(m.get(c.id))===JSON.stringify(c.after));
 if(!found)return m;
 for(const c of f.changes){assert.deepEqual(m.get(c.id),c.after);m.set(c.id,c.before);}
 return m;
}
