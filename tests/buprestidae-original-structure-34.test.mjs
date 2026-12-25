import {projectButterfly4PriorCsv} from './helpers/a-butterfly4-successor.mjs';
import {projectOriginalAuthorSuccessor} from './helpers/original-author-successor.mjs';
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {buildInsectPath} from '../src/utils/insectSlug.js';
const read=relative=>{const raw=fs.readFileSync(new URL(relative,import.meta.url),'utf8');return relative.endsWith('/insects.csv')?projectButterfly4PriorCsv(raw):raw};
const raw=read('../data/source_audits/buprestidae-original-structure-34-2026-12-23.json');
const fixture=JSON.parse(raw);
const rows=toObjects(parseCsv(read('../normalized_data/insects.csv'))).map(row=>{const copy={...row};delete copy.__recordIndex;return copy;});
const byId=new Map(rows.map(x=>[x.insect_id,x]));
const approved=new Map(fixture.changes.map(x=>[x.id,x]));
const exact=(row,expected)=>assert.deepEqual(row,expected);
test('Buprestidae original classification 34 exact successor rows, 21 tribe-only and 13 subfamily and tribe; hold unchanged',()=>{
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'8065529177d0b45daea88d123e9086286fd11f2402f02fca441d431c5327b0bc');
 assert.equal(read('../normalized_data/insects.csv'),read('../public/insects.csv'));
 assert.equal(rows.length,10079);
 assert.equal(byId.size,rows.length);
 assert.equal(approved.size,34);
 assert.equal(fixture.changes.filter(x=>x.fields.length===2).length,21);
 assert.equal(fixture.changes.filter(x=>x.fields.length===4).length,13);
 for(const c of fixture.changes){
  assert.equal(c.id,c.before.insect_id);
  assert.equal(c.id,c.after.insect_id);
  assert.equal(c.after.family,'Buprestidae');
  assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]),c.fields);
  assert.ok(c.fields.every(k=>['subfamily','subfamily_jp','tribe','tribe_jp'].includes(k)));
  exact(projectOriginalAuthorSuccessor(byId.get(c.id),c.after,'bup34'),c.after);
  assert.throws(()=>exact(c.before,c.after),{name:'AssertionError'});
  for(const [k,v] of Object.entries(c.after))assert.throws(()=>exact({...c.after,[k]:v+'__tampered__'},c.after),{name:'AssertionError'});
 }
 exact(byId.get(fixture.hold.insect_id),fixture.hold);
});
test('Buprestidae 34 classification successors preserve stable Japanese and English insect routes',()=>{
 const old=convertNormalizedDataToStandardFormat(rows.map(x=>approved.get(x.insect_id)?.before||x),[],[]).beetles;
 const next=convertNormalizedDataToStandardFormat(rows,[],[]).beetles;
 assert.ok(old.length>0);
 const lookup=new Map(next.map(x=>[x.id,x]));
 for(const id of approved.keys()){
  const b=old.find(x=>x.id===id),a=lookup.get(id);
  assert.ok(b&&a,id);
  for(const lang of ['ja','en'])assert.equal(buildInsectPath(b,lang),buildInsectPath(a,lang),id);
  assert.equal(b.scientificName,a.scientificName,id);
  assert.equal(b.name,a.name,id);
 }
});
