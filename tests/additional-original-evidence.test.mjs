import { beforeAdultEcologyRaw } from './helpers/adult-ecology-history.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {collectGeneralNoteIssues} from '../scripts/lib/generalNoteQuality.mjs';
import {additionalAphidSuccessor,aphidExact,projectAphidSuccessor} from './helpers/aphidNomenclatureSuccessor.mjs';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const configs={
 insects:['insect_id','78e587a621c7502c3ce681d5a54ae1ec5d0aa3dabf8b89c3ef5a0b2b7ee05c9c',47],
 general_notes:['record_id','3d6d1053a7922bba5ce1d95cf0bb01d233d4d3c0bd54c270bf788072c3fa62ea',2],
 hostplants:['record_id','5be4e184f1bc5706f23496cf12395d478d3bb18a97670d00ea75e3a9ba9d67fe',2]
};
const exact=(row,value)=>row&&Object.keys(row).filter(k=>k!=='__recordIndex').length===Object.keys(value).length&&Object.entries(value).every(([k,v])=>row[k]===v);
// Preserve the historical sealed H824 author-parentheses ledger; only its evaluator
// projects the independently sealed, exact successor row back to that expected state.
const successorBytes=fs.readFileSync(path.join(ROOT,'data/source_audits/insect-simple-nomenclature-seven-2026-12-23.json'));
assert.equal(crypto.createHash('sha256').update(successorBytes).digest('hex'),'a2556d11e04fc37052f7c76faad15c4200c877187b0d5dd504a524861a13f93a');
const successorRows=JSON.parse(successorBytes).filter(c=>c.id==='species-H824');
assert.equal(successorRows.length,1);
const h824=successorRows[0];
assert.equal(h824.before.insect_id,h824.id);
assert.equal(h824.after.insect_id,h824.id);
assert.deepEqual(h824.after,{...h824.before,year:'1934',scientific_name:'Schenklingia sauteri (Chen, 1934)'});

// The original combination is Colasposoma auripennis in Motschulsky (1860,
// original description p.179). The later original-image audit explicitly
// supersedes only the two authority fields of the historical H941 seal.
const nomenclatureBytes=fs.readFileSync(path.join(ROOT,'data/source_audits/dec23-nomenclature-nine-2026-12-23.json'));
assert.equal(crypto.createHash('sha256').update(nomenclatureBytes).digest('hex'),'66a7603b84689c7ef875a44b874e2ab79fcac98bdfe1a0b9026efea412ff1f22');
const h941Rows=JSON.parse(nomenclatureBytes).filter(c=>c.id==='species-H941');
assert.equal(h941Rows.length,1);
const h941=h941Rows[0];
assert.equal(h941.before.insect_id,h941.id);
assert.equal(h941.after.insect_id,h941.id);
assert.deepEqual(h941.after,{...h941.before,author:'Motschulsky',scientific_name:'Colasposoma auripenne Motschulsky, 1860'});
assert.equal(h941.before.author,'(Motschulsky)');
assert.equal(h941.before.scientific_name,'Colasposoma auripenne (Motschulsky, 1860)');


for(const [table,[idField,digest,count]] of Object.entries(configs)){
 const raw=fs.readFileSync(path.join(ROOT,'normalized_data',table+'.csv'));
 const rows=toObjects(parseCsv(beforeAdultEcologyRaw(raw, table).toString('utf8')));
 const bytes=fs.readFileSync(path.join(ROOT,'data/source_audits/additional-original-'+table+'-2026-12-23.json'));
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),digest);
 const ledger=JSON.parse(bytes);assert.equal(ledger.base_commit,'06c02e8e0961b0534809b9a7434b231c58c8a457');
 assert.deepEqual(ledger.counts,{modified:count,removed:0});
 assert.equal(ledger.changes.length,count);assert.equal(new Set(ledger.changes.map(c=>c.id)).size,count);
 function validate(list){
  const m=new Map(list.map(x=>[x[idField],x]));assert.equal(m.size,list.length);
  for(const c of ledger.changes){assert.equal(c.id,c.before[idField]);assert.equal(c.id,c.after[idField]);assert.notDeepEqual(c.before,c.after);assert.ok(c.evidence);let actual=m.get(c.id);if(table==='insects'&&c.id===h824.id){assert.deepEqual(c.after,h824.before,'sealed H824 predecessor');assert.ok(exact(actual,h824.after),'sealed H824 exact successor');actual=h824.before;}if(table==='insects'&&c.id===h941.id){assert.deepEqual(c.after,h941.before,'sealed H941 predecessor');assert.deepEqual(c.before,h941.after,'sealed H941 original state explicitly restored');assert.ok(exact(actual,h941.after),'sealed H941 exact successor');actual=h941.before;}if(table==='insects'&&c.id===additionalAphidSuccessor){assert.deepEqual(c.after,aphidExact.get(c.id).before,'sealed aphid predecessor');actual=projectAphidSuccessor(actual,c.id,c.after);}assert.ok(exact(actual,c.after),c.id);if(table==='general_notes')assert.deepEqual(collectGeneralNoteIssues(c.after),[]);}
 }
 test(table+' additional original evidence and mirrors',()=>{validate(rows);assert.deepEqual(raw,fs.readFileSync(path.join(ROOT,'public',table+'.csv')));});
 test(table+' reject reversion of each record',()=>{for(const c of ledger.changes)assert.throws(()=>validate(rows.map(row=>row[idField]===c.id?(table==='insects'&&c.id===h941.id?h941.before:c.before):row)),{name:'AssertionError'},c.id);});
 if(table==='insects')test('H941 original-image successor rejects rollback and every single-field mutation',()=>{
  assert.throws(()=>validate(rows.map(row=>row.insect_id===h941.id?h941.before:row)),{name:'AssertionError'});
  for(const [field,value] of Object.entries(h941.after)){
   assert.throws(()=>validate(rows.map(row=>row.insect_id===h941.id?{...h941.after,[field]:value+'__tampered__'}:row)),{name:'AssertionError'},field);
  }
  for(const field of ['author','scientific_name']){
   assert.throws(()=>validate(rows.map(row=>row.insect_id===h941.id?{...h941.after,[field]:h941.before[field]}:row)),{name:'AssertionError'},field);
  }
 });
 if(table==='insects')test('H824 successor is required independently of prior sealed author correction',()=>{assert.throws(()=>validate(rows.map(row=>row.insect_id===h824.id?h824.before:row)),{name:'AssertionError'});assert.throws(()=>validate(rows.map(row=>row.insect_id===h824.id?{...h824.after,notes:'未確認'}:row)),{name:'AssertionError'});});
}
