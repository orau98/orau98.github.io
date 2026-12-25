import {projectButterfly7HistoricRead} from './helpers/butterfly7-production-successor.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {author6Ledger,author6Exact,exactAuthor6Row,projectAphidAuthor6Successor} from './helpers/aphid-author6-successor.mjs';
import {aphidLedger} from './helpers/aphidNomenclatureSuccessor.mjs';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {buildInsectPath} from '../src/utils/insectSlug.js';
const read=p=>projectButterfly7HistoricRead(p,fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const raw=read('../normalized_data/insects.csv');
const rows=toObjects(parseCsv(raw));
const byId=new Map(rows.map(r=>[r.insect_id,r]));
test('6 exact primary-image authority-only corrections preserve full names and all other fields',()=>{
 assert.equal(raw,read('../public/insects.csv'));
 assert.equal(byId.size,10078);
 assert.ok(!byId.has('species-22707'));
 assert.ok(byId.get('species-22706').synonyms.includes('Olenecamptus bilobus nipponensis'));
 assert.equal(author6Exact.size,6);
 const c=author6Ledger.changes;
 assert.equal(c.filter(r=>r.after.author==='('+r.before.author+')').length,6);
 assert.deepEqual(c.filter(r=>r.after.author!=='('+r.before.author+')').map(r=>r.id).sort(),[]);
 for(const r of c){
  assert.equal(r.before.insect_id,r.id);
  assert.equal(r.after.insect_id,r.id);
  assert.deepEqual(Object.keys(r.before).filter(k=>r.before[k]!==r.after[k]),['author']);
  assert.ok(r.evidence&&r.original_image_sha256);
  assert.ok(exactAuthor6Row(byId.get(r.id),r.after),r.id);
  assert.equal(exactAuthor6Row(r.before,r.after),false,r.id+' rollback');
  for(const [k,v] of Object.entries(r.after))assert.equal(exactAuthor6Row({...r.after,[k]:v+'__tampered__'},r.after),false,r.id+' '+k);
 }
});
test('one historical 237 row seals admit only this complete authority-only successor; no other history changes',()=>{
 const ids=aphidLedger.changes.filter(r=>author6Exact.has(r.id)).map(r=>r.id).sort();
 assert.equal(ids.length,1);assert.deepEqual(ids,author6Ledger.aphid237_successors);
 for(const id of ids){
  const old=aphidLedger.changes.find(r=>r.id===id).after,next=author6Exact.get(id);
  assert.deepEqual(next.before,old);
  assert.deepEqual(projectAphidAuthor6Successor(byId.get(id),old),old);
  assert.throws(()=>projectAphidAuthor6Successor(next.before,old),{name:'AssertionError'});
  for(const [k,v] of Object.entries(next.after))assert.throws(()=>projectAphidAuthor6Successor({...next.after,[k]:v+'__tampered__'},old),{name:'AssertionError'},id+' '+k);
 }
});
test('all generated aphid species names, ids and both locale routes stay unchanged',()=>{
 const baseline=convertNormalizedDataToStandardFormat(rows.map(r=>author6Exact.get(r.insect_id)?.before||r),[],[]).aphids;
 const after=new Map(convertNormalizedDataToStandardFormat(rows,[],[]).aphids.map(r=>[r.id,r]));
 assert.equal(baseline.length,after.size);
 for(const b of baseline){
  const a=after.get(b.id);
  assert.ok(a,b.id);
  assert.equal(b.scientificName,a.scientificName,b.id);
  assert.equal(b.name,a.name,b.id);
  for(const locale of ['ja','en'])assert.equal(buildInsectPath(b,locale),buildInsectPath(a,locale),b.id);
 }
});
