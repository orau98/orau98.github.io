import {projectSeventhPriorRaw,projectSeventhPriorNoteMap} from './seventh-six-source-successor.mjs';
import {projectHistoricalInstagramRead} from './instagram-refresh-successor.mjs';
import {projectEightPriorBib} from './eight-hosts-primary-successor.mjs';
import {projectMyricaPriorRaw,projectMyricaPriorHostRows} from './jhj154-myrica-gale-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const sha=x=>createHash('sha256').update(x).digest('hex');
const bytes=fs.readFileSync(new URL('../../data/source_audits/tamadera2025-21795-correction.json',import.meta.url));
assert.equal(sha(bytes),'b6bfa9c04171fc56d29d83d2f8b59c9e73b191d9d6ad847785d5308ac8330d12');
export const tamadera21795=JSON.parse(bytes);
function invert(raw,c){
 assert.equal(sha(raw),c.after_sha256,'exact current whole CSV');
 const lines=raw.match(/[^\r\n]*(?:\r\n|\n|$)/g).filter(Boolean);
 assert.equal(lines[c.line],c.afterRaw);
 assert.equal(raw.split(c.afterRaw).length,2);
 assert.equal(raw.split(c.beforeRaw).length,1);
 lines[c.line]=c.beforeRaw;
 const before=lines.join('');
 assert.equal(sha(before),c.before_sha256,'exact historical whole CSV');
 return before;
}
export function projectTamaderaPriorRaw(input,name,{strict=false}={}){
 const raw=name==='hostplants.csv'?projectMyricaPriorRaw(input):projectSeventhPriorRaw(input,'general_notes').toString('utf8'),c=tamadera21795.changes[name];assert.ok(c,name);
 const hash=sha(raw);
 if(hash===c.after_sha256)return invert(raw,c);
 if(strict||raw.includes(tamadera21795.source.key)||raw.includes(tamadera21795.changes['hostplants.csv'].after.record_id))assert.equal(hash,c.after_sha256,'successor tamper');
 return raw;
}
export function projectTamaderaPriorHostRows(input){
 input=projectMyricaPriorHostRows(input);
 const c=tamadera21795.changes['hostplants.csv'],found=input.filter(x=>x.record_id===c.after.record_id);
 if(!found.length)return input;
 assert.equal(input.length,22090);assert.deepEqual(found,[c.after]);assert.deepEqual(input[c.line-1],c.after);assert(!input.some(x=>x.record_id===c.before.record_id));
 const copy=[...input];copy[c.line-1]=c.before;return copy;
}
export function projectTamaderaPriorNoteMap(input){
 const c=tamadera21795.changes['general_notes.csv'],m=projectSeventhPriorNoteMap(input),v=m.get(c.after.record_id);
 if(v?.reference?.includes(tamadera21795.source.key)){assert.deepEqual(v,c.after);m.set(c.before.record_id,c.before);}
 return m;
}
export function projectTamaderaPriorBib(input,{strict=false}={}){
 const raw=projectEightPriorBib(input),b=tamadera21795.bib,hash=sha(raw);
 if(hash!==b.after_sha256){if(strict||raw.includes(tamadera21795.source.key))assert.equal(hash,b.after_sha256,'exact bibliography successor');return raw;}
 assert(raw.endsWith(b.addedLine+'];\n'));const out=raw.slice(0,-(b.addedLine.length+3))+'];\n';assert.equal(sha(out),b.before_sha256);return out;
}
export function projectTamaderaHistoricRead(path,input){
 let out;
 if(/(^|\/)hostplants\.csv$/.test(path))out=projectTamaderaPriorRaw(input,'hostplants.csv');
 else if(/(^|\/)general_notes\.csv$/.test(path))out=projectTamaderaPriorRaw(input,'general_notes.csv');
 else if(/(^|\/)bibliographySupplement\.js$/.test(path))out=projectTamaderaPriorBib(input);
 else return projectHistoricalInstagramRead(path,input);
 return Buffer.isBuffer(input)?Buffer.from(out):out;
}
