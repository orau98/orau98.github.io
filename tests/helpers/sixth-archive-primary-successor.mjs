import {projectSeventhPriorRaw,projectSeventhPriorHostRows} from './seventh-six-source-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/sixth-standard-II-23-archive-original-2026-12-26.json',import.meta.url));
assert.equal(sha(bytes),'ce82e695f8faa059d69616ff71cb4f0d355512b6d7ff7679bc0cb71045796cdd');
export const sixthArchive=JSON.parse(bytes);
const archive=sixthArchive.archived;
const fix=sixthArchive.family_fix;
const ids=new Set(archive.map(x=>x.record_id));
const latestMarker='hostplant-primary-2770-haritsurumasaki';
export function projectSixthPriorRaw(input,{strict=false}={}){
 const raw=projectSeventhPriorRaw(input,'hostplants').toString('utf8'),hash=sha(raw);
 if(hash!==sixthArchive.after_sha256){
  if(strict||(raw.includes(latestMarker)&&archive.some(x=>!raw.includes(x.record_id))))assert.equal(hash,sixthArchive.after_sha256,'exact reversible archive and family restoration');
  return raw;
 }
 const lines=raw.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 assert.equal(lines.length,sixthArchive.after_count+1);
 assert.equal(lines[fix.after_line_index],fix.corrected_text);lines[fix.after_line_index]=fix.original_text;
 for(const a of archive){assert(!raw.includes(a.record_id));lines.splice(a.original_line_index,0,a.original_text);}
 const prior=lines.join('');assert.equal(sha(prior),sixthArchive.before_sha256);return prior;
}
export function projectSixthPriorHostRows(input){
 input=projectSeventhPriorHostRows(input);
 const latest=input.some(x=>x.record_id===latestMarker),found=input.filter(x=>ids.has(x.record_id));
 if(!latest||found.length===archive.length)return input;
 assert.equal(found.length,0);assert.equal(input.length,sixthArchive.after_count);
 const prior=[...input];const i=prior.findIndex(x=>x.record_id===fix.record_id);assert(i>=0);assert.deepEqual(prior[i],fix.after);prior[i]=fix.before;
 for(const a of archive)prior.splice(a.original_line_index-1,0,a.before);
 assert.equal(prior.length,sixthArchive.before_count);return prior;
}
