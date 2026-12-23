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
 insects:['insect_id','78e587a621c7502c3ce681d5a54ae1ec5d0aa3dabf8b89c3ef5a0b2b7ee05c9c',47],
 general_notes:['record_id','3d6d1053a7922bba5ce1d95cf0bb01d233d4d3c0bd54c270bf788072c3fa62ea',2],
 hostplants:['record_id','5be4e184f1bc5706f23496cf12395d478d3bb18a97670d00ea75e3a9ba9d67fe',2]
};
const exact=(row,value)=>row&&Object.keys(row).filter(k=>k!=='__recordIndex').length===Object.keys(value).length&&Object.entries(value).every(([k,v])=>row[k]===v);
for(const [table,[idField,digest,count]] of Object.entries(configs)){
 const raw=fs.readFileSync(path.join(ROOT,'normalized_data',table+'.csv'));
 const rows=toObjects(parseCsv(raw.toString('utf8')));
 const bytes=fs.readFileSync(path.join(ROOT,'data/source_audits/additional-original-'+table+'-2026-12-23.json'));
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),digest);
 const ledger=JSON.parse(bytes);assert.equal(ledger.base_commit,'06c02e8e0961b0534809b9a7434b231c58c8a457');
 assert.deepEqual(ledger.counts,{modified:count,removed:0});
 assert.equal(ledger.changes.length,count);assert.equal(new Set(ledger.changes.map(c=>c.id)).size,count);
 function validate(list){
  const m=new Map(list.map(x=>[x[idField],x]));assert.equal(m.size,list.length);
  for(const c of ledger.changes){assert.equal(c.id,c.before[idField]);assert.equal(c.id,c.after[idField]);assert.notDeepEqual(c.before,c.after);assert.ok(c.evidence);assert.ok(exact(m.get(c.id),c.after),c.id);if(table==='general_notes')assert.deepEqual(collectGeneralNoteIssues(c.after),[]);}
 }
 test(table+' additional original evidence and mirrors',()=>{validate(rows);assert.deepEqual(raw,fs.readFileSync(path.join(ROOT,'public',table+'.csv')));});
 test(table+' reject reversion of each record',()=>{for(const c of ledger.changes)assert.throws(()=>validate(rows.map(row=>row[idField]===c.id?c.before:row)),{name:'AssertionError'},c.id);});
}
