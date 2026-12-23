import fs from 'node:fs';import test from 'node:test';import assert from 'node:assert/strict';import crypto from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getReferenceMetaList,getCompactReferenceMeta,getSourceLink} from '../src/utils/sourceLinks.js';
const bytes=fs.readFileSync('data/source_audits/dec23-actinotia-author-correction-2026-12-23.json');
const fixture=JSON.parse(bytes),changes=fixture.changes;
const input=fs.readFileSync('normalized_data/hostplants.csv');
const rows=toObjects(parseCsv(input.toString('utf8'))).map(({__recordIndex,...r})=>r);
const parseRaw=raw=>toObjects(parseCsv(input.toString('utf8').split('\n')[0]+'\n'+raw)).map(({__recordIndex,...r})=>r)[0];
const expected=new Map(fixture.linkedBeforeRaw.map(raw=>{const r=parseRaw(raw);return [r.record_id,r]}));
for(const x of changes){assert.deepEqual(expected.get(x.before.record_id),x.before);expected.set(x.after.record_id,x.after);}
function verify(list){
 const actual=list.filter(r=>['species-5920','species-5921'].includes(r.insect_id));assert.equal(actual.length,7);assert.equal(new Set(actual.map(r=>r.record_id)).size,7);
 for(const row of actual)assert.deepEqual(row,expected.get(row.record_id),row.record_id);
 for(const x of changes)assert.deepEqual(list.find(r=>r.record_id===x.after.record_id),x.after);
}
test('published explicit 1986 correction of 1983 misidentification preserves exactly seven existing records and IDs',()=>{
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'9c714a253975a7b898be88ea4c72f6464cdf22da017c0bbb60ef1c6ea440a6b4');
 assert.deepEqual(input,fs.readFileSync('public/hostplants.csv'));verify(rows);
 const correction=changes.find(x=>x.after.record_id==='hostplant-913285').after;
 assert.equal(correction.insect_id,'species-5921');assert.equal(correction.plant_part,'');assert.equal(correction.life_stage,'幼虫');
 const truePolyodon=changes.find(x=>x.after.record_id==='hostplant-913321').after;
 assert.equal(truePolyodon.insect_id,'species-5920');assert.equal(truePolyodon.plant_part,'');assert.equal(truePolyodon.life_stage,'幼虫');
});
test('both original and correction article exact links in order; no broad author-year alias',()=>{
 const ref=changes.find(x=>x.after.record_id==='hostplant-913285').after.reference;
 assert.deepEqual(getReferenceMetaList(ref).map(x=>x.link),[
 'https://publ.moth.jp/tsushin/101-150/jhj121.pdf#page=7','https://publ.moth.jp/tsushin/101-150/jhj134.pdf#page=15']);
 assert.equal(getSourceLink('小木広行 (1983)'),null);
 assert.equal(getSourceLink('ga-tsushin-134-ogi-1986b p. 143'),'https://publ.moth.jp/tsushin/101-150/jhj134.pdf#page=15');
});
test('reject both row rollbacks and unrelated changes to any field',()=>{
 for(const x of changes){
  assert.throws(()=>verify(rows.map(r=>r.record_id===x.after.record_id?x.before:r)));
  for(const [k,v] of Object.entries(x.after))assert.throws(()=>verify(rows.map(r=>r.record_id===x.after.record_id?{...r,[k]:v+'-tampered'}:r)));
 }
});
