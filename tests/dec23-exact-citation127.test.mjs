import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getSourceLink,getReferenceMetaList} from '../src/utils/sourceLinks.js';
const ledgerUrl = new URL('../data/source_audits/dec23-exact-citation127-2026-12-23.json',import.meta.url);
const ledgerBytes=fs.readFileSync(ledgerUrl);
const changes=JSON.parse(ledgerBytes);
const expectedHash='2e431fd420ffe4b9085b4ea24fbe3ff2bbb53de3c1342ddd7624ecafc144045b';
function read(name){
  return toObjects(parseCsv(fs.readFileSync(new URL(name,import.meta.url),'utf8'))).map(({__recordIndex,...row})=>row);
}
function verify(rows){
  const byId=new Map(rows.map(row=>[row.record_id,row]));
  assert.equal(byId.size,rows.length);
  for(const {before,after,url} of changes){
    assert.deepEqual(byId.get(after.record_id),after,after.record_id);
    assert.deepEqual({...before,reference:after.reference},after,after.record_id);
    const oldAtoms=before.reference.split(/[;；]/).map(x=>x.trim()).filter(Boolean);
    const newAtoms=after.reference.split(/[;；]/).map(x=>x.trim()).filter(Boolean);
    const added=newAtoms.filter(a=>!oldAtoms.includes(a));
    assert.equal(added.length,1,after.record_id);
    assert.equal(getSourceLink(added[0]),url,after.record_id);
    assert.ok(getReferenceMetaList(after.reference).some(x=>x.link===url),after.record_id);
    const removed=oldAtoms.filter(a=>!newAtoms.includes(a));
    assert.equal(removed.length,1,after.record_id);
    assert.equal(getSourceLink(removed[0]),null,removed[0]);
  }
}
test('citation ledger is sealed, exact and does not change biological records',()=>{
  assert.equal(createHash('sha256').update(ledgerBytes).digest('hex'),expectedHash);
  assert.equal(changes.length,127);assert.equal(new Set(changes.map(x=>x.after.record_id)).size,127);
  const src=read('../normalized_data/hostplants.csv'),pub=read('../public/hostplants.csv');
  assert.deepEqual(src,pub);verify(src);
});
test('each single reverted citation is rejected',()=>{
  const rows=read('../normalized_data/hostplants.csv');
  const indices=new Map(rows.map((row,i)=>[row.record_id,i]));
  for(const {before,after} of changes){
    const i=indices.get(after.record_id), saved=rows[i];
    rows[i]=before;
    assert.throws(()=>verify(rows),undefined,after.record_id);
    rows[i]=saved;
  }
});
