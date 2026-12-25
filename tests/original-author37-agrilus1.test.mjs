import {projectButterfly4PriorCsv} from './helpers/a-butterfly4-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {authorLedger,authorExact,exactAuthorRow,projectOriginalAuthorSuccessor} from './helpers/original-author-successor.mjs';
import {aphidLedger} from './helpers/aphidNomenclatureSuccessor.mjs';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {buildInsectPath} from '../src/utils/insectSlug.js';
const read=p=>{const raw=fs.readFileSync(new URL(p,import.meta.url),'utf8');return p.endsWith('/insects.csv')?projectButterfly4PriorCsv(raw):raw};
const normalized=read('../normalized_data/insects.csv');
const rows=toObjects(parseCsv(normalized));
const byId=new Map(rows.map(r=>[r.insect_id,r]));
const bup=JSON.parse(read('../data/source_audits/buprestidae-original-structure-34-2026-12-23.json'));
test('37 authors and one provisional Agrilus epithet exactly match the new original evidence, and only those fields',()=>{
 assert.equal(normalized,read('../public/insects.csv'));
 assert.equal(rows.length,10079);
 assert.equal(byId.size,rows.length);
 assert.equal(authorExact.size,38);
 assert.equal(authorLedger.changes.filter(r=>r.field==='author').length,37);
 assert.equal(authorLedger.changes.filter(r=>r.field==='species').length,1);
 for(const c of authorLedger.changes) {
  assert.equal(c.before.insect_id,c.id);
  assert.equal(c.after.insect_id,c.id);
  assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]),[c.field]);
  assert.ok(c.evidence);
  assert.ok(exactAuthorRow(byId.get(c.id),c.after),c.id);
  assert.equal(exactAuthorRow(c.before,c.after),false,c.id+' rollback');
  for(const [k,v] of Object.entries(c.after))assert.equal(exactAuthorRow({...c.after,[k]:v+'__tampered__'},c.after),false,c.id+' '+k);
 }
 const agrilus=authorExact.get('species-10121');
 assert.equal(agrilus.before.species,'sp.2');
 assert.equal(agrilus.after.species,'sp.1');
 assert.equal(agrilus.after.scientific_name,'Agrilus sp.1');
 assert.equal(authorExact.get('species-21017').after.synonyms,authorExact.get('species-21017').before.synonyms,'separate synonym remains held');
});
test('historical 237 and 34 sealed rows project only the 11 author and one Agrilus exact successors',()=>{
 for(const [scope,old,ids] of [['aphid237',aphidLedger.changes,authorLedger.aphid237_successors],['bup34',bup.changes,authorLedger.bup34_successors]]){
  assert.deepEqual(old.filter(c=>authorExact.has(c.id)).map(c=>c.id).sort(),[...ids].sort());
  for(const id of ids){
   const historical=old.find(c=>c.id===id).after,successor=authorExact.get(id);
   assert.deepEqual(successor.before,historical,id);
   assert.deepEqual(projectOriginalAuthorSuccessor(byId.get(id),historical,scope),historical);
   assert.throws(()=>projectOriginalAuthorSuccessor(successor.before,historical,scope),{name:'AssertionError'});
   for(const [k,v] of Object.entries(successor.after))assert.throws(()=>projectOriginalAuthorSuccessor({...successor.after,[k]:v+'__tampered__'},historical,scope),{name:'AssertionError'},id+' '+k);
  }
 }
});
test('corrected raw author and Agrilus epithet do not alter generated scientific names, IDs or either locale route',()=>{
 const before=convertNormalizedDataToStandardFormat(rows.map(r=>authorExact.get(r.insect_id)?.before||r),[],[]);
 const after=convertNormalizedDataToStandardFormat(rows,[],[]);
 for(const key of ['aphids','beetles']){
  const old=before[key],current=new Map(after[key].map(r=>[r.id,r]));
  for(const b of old.filter(r=>authorExact.has(r.id))){
   const a=current.get(b.id);assert.ok(a,b.id);
   assert.equal(b.scientificName,a.scientificName,b.id);
   assert.equal(b.name,a.name,b.id);
   for(const locale of ['ja','en'])assert.equal(buildInsectPath(b,locale),buildInsectPath(a,locale),b.id);
  }
 }
});
