import {projectSourceAdditionsPriorRaw} from './helpers/twenty-second-source-additions-successor.mjs';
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
 insects:['insect_id','5e6e4ea54178d742c13cfa67378f17e40fb66b2c05826e80dadd3455ea4537ee',58,0],
 general_notes:['record_id','ae0a793dd64aeb74d80e5d82c4d7d3cd347e5eff99ee9297b8c554c2725a238b',11,7],
 plant_profiles:['profile_id','3ebc169ee4c2a9ed37545c2eddaff8e9d638c54538c8cc46011bc06017dd8f79',2,0],
};
function audit(table){
 const [key,sha,m,d]=configs[table];const json=fs.readFileSync(path.join(ROOT,'data/source_audits/next-original-'+table+'-2026-12-23.json'));assert.equal(crypto.createHash('sha256').update(json).digest('hex'),sha);
 const j=JSON.parse(json);assert.deepEqual(j.counts,{modified:m,removed:d});assert.equal(j.changes.length,m+d);assert.equal(new Set(j.changes.map(c=>c.id)).size,m+d);return {key,changes:j.changes};
}
const rows=table=>toObjects(parseCsv(projectSourceAdditionsPriorRaw(fs.readFileSync(path.join(ROOT,'normalized_data',table+'.csv'),'utf8'),table)));
const exact=(row,value)=>row&&Object.keys(row).filter(k=>k!=='__recordIndex').length===Object.keys(value).length&&Object.entries(value).every(([k,v])=>row[k]===v);
function validate(table,list){
 const {key,changes}=audit(table),m=new Map(list.map(x=>[x[key],x]));assert.equal(m.size,list.length);
 for(const c of changes){assert.ok(c.evidence);if(c.after){assert.ok(exact(m.get(c.id),c.after),c.id);assert.equal(c.before[key],c.after[key]);if(table==='general_notes')assert.deepEqual(collectGeneralNoteIssues(c.after),[]);}else assert.ok(!m.has(c.id),c.id)}
 if(table==='general_notes')for(const x of ['note-1002601','note-1003657-adult-season','note-1003659-adult-season','note-1003664-adult-season','note-1003684-adult-season','note-999018','note-999060'])assert.ok(m.has(x),x);
}
for(const table of Object.keys(configs)){
 test(table+' exact later source corrections and mirrors',()=>{
  validate(table,rows(table));if(table!=='plant_profiles')assert.deepEqual(fs.readFileSync(path.join(ROOT,'normalized_data',table+'.csv')),fs.readFileSync(path.join(ROOT,'public',table+'.csv')));
 });
 test(table+' single record revert is rejected',()=>{
  const list=rows(table),{key,changes}=audit(table);for(const c of changes)assert.throws(()=>validate(table,c.after?list.map(r=>r[key]===c.id?c.before:r):[...list,c.before]),{name:'AssertionError'},c.id);
 });
}
