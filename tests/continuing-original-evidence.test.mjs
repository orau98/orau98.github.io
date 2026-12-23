import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {collectGeneralNoteIssues} from '../scripts/lib/generalNoteQuality.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const configs={
 hostplants:['record_id','3023e8909739e0004b160009376810a9a75b8c88002ff4cc2f4b4706cf2b800a',1,0],
 insects:['insect_id','6b60847db397dbd7e899e542ba29a7d33872bfbc73559271aa73658950331c53',38,0],
 general_notes:['record_id','edee236d640ef6a5315e50f96848ff012ec1beb9406a414b333184ae635434d7',9,20],
 plant_profiles:['profile_id','37dd42e8bcdc6b7cafc0c45946439f0f8f3ab25953ebff6579f81111c41ceecc',1,0],
};
function audit(table){
 const [key,sha,m,d]=configs[table];const json=fs.readFileSync(path.join(ROOT,'data/source_audits/continuing-original-'+table+'-2026-12-23.json'));assert.equal(crypto.createHash('sha256').update(json).digest('hex'),sha);
 const j=JSON.parse(json);assert.deepEqual(j.counts,{modified:m,removed:d});assert.equal(j.changes.length,m+d);assert.equal(new Set(j.changes.map(c=>c.id)).size,m+d);return {key,changes:j.changes};
}
const rows=table=>toObjects(parseCsv(fs.readFileSync(path.join(ROOT,'normalized_data',table+'.csv'),'utf8')));
const exact=(row,value)=>row&&Object.keys(row).filter(k=>k!=='__recordIndex').length===Object.keys(value).length&&Object.entries(value).every(([k,v])=>row[k]===v);
function validate(table,list){
 const {key,changes}=audit(table),m=new Map(list.map(x=>[x[key],x]));assert.equal(m.size,list.length);
 for(const c of changes){assert.ok(c.evidence);if(c.after){assert.ok(exact(m.get(c.id),c.after),c.id);assert.equal(c.before[key],c.after[key]);if(table==='general_notes')assert.deepEqual(collectGeneralNoteIssues(c.after),[]);}else assert.ok(!m.has(c.id),c.id)}
 if(table==='general_notes')for(const x of ['note-1000084','note-999568','note-999457'])assert.ok(m.has(x),x);
}
for(const table of Object.keys(configs)){
 test(table+' exact later source corrections and mirrors',()=>{
  validate(table,rows(table));if(table!=='plant_profiles')assert.deepEqual(fs.readFileSync(path.join(ROOT,'normalized_data',table+'.csv')),fs.readFileSync(path.join(ROOT,'public',table+'.csv')));
 });
 test(table+' single record revert is rejected',()=>{
  const list=rows(table),{key,changes}=audit(table);for(const c of changes)assert.throws(()=>validate(table,c.after?list.map(r=>r[key]===c.id?c.before:r):[...list,c.before]),{name:'AssertionError'},c.id);
 });
}
