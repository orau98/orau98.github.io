import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {notesBeforeCitation188} from '../scripts/lib/decemberNoteHistory.mjs';
import {collectGeneralNoteIssues} from '../scripts/lib/generalNoteQuality.mjs';
import {followingAphidSuccessor,projectAphidSuccessor} from './helpers/aphidNomenclatureSuccessor.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const tableInfo={
 insects:['insect_id','82fd61a464df37c9c59ded37e4ab78239b43b587874807a149c11d352dc94122'],
 general_notes:['record_id','a98c50bb0106c24678f58d1303d65910968978ec37d7b48b215b15fed667f7c1'],
};
const exact=(row,value)=>row&&Object.keys(row).filter(k=>k!=='__recordIndex').length===Object.keys(value).length&&Object.entries(value).every(([k,v])=>row[k]===v);
for(const [table,[idField,sha]] of Object.entries(tableInfo)){
 const raw=fs.readFileSync(path.join(ROOT,'normalized_data',table+'.csv'));
 const rows=toObjects(parseCsv(raw.toString('utf8')));
 const data=fs.readFileSync(path.join(ROOT,'data/source_audits/following-original-'+table+'-2026-12-23.json'));
 assert.equal(crypto.createHash('sha256').update(data).digest('hex'),sha);
 const ledger=JSON.parse(data);assert.equal(ledger.base_commit,'4cd509af5a37da59c08eba4831e6bdeaf3e5bbe5');
 assert.deepEqual(ledger.counts,{modified:14,removed:0});
 assert.equal(ledger.changes.length,14);assert.equal(new Set(ledger.changes.map(c=>c.id)).size,14);
 function validate(list){
  let m=new Map(list.map(x=>[x[idField],x]));assert.equal(m.size,list.length);
  if(table==='general_notes') m=notesBeforeCitation188(new Map([...m].map(([id,{__recordIndex,...row}])=>[id,row])));
  for(const c of ledger.changes){assert.equal(c.id,c.before[idField]);assert.equal(c.id,c.after[idField]);assert.notDeepEqual(c.before,c.after);assert.ok(c.evidence);assert.ok(exact(table==='insects'&&c.id===followingAphidSuccessor?projectAphidSuccessor(m.get(c.id),c.id,c.after):m.get(c.id),c.after),c.id);if(table==='general_notes')assert.deepEqual(collectGeneralNoteIssues(c.after),[]);}
 }
 test(table+' following source evidence, exact data and mirrors',()=>{validate(rows);assert.deepEqual(raw,fs.readFileSync(path.join(ROOT,'public',table+'.csv')));});
 test(table+' following source reversion rejects every changed row',()=>{for(const c of ledger.changes)assert.throws(()=>validate(rows.map(row=>row[idField]===c.id?c.before:row)),{name:'AssertionError'},c.id);});
}
