import {projectEighthPriorHostRows} from './helpers/eighth-nine-page-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getSourceLink,getReferenceMeta,getCompactReferenceMeta,getReferenceMetaList} from '../src/utils/sourceLinks.js';
const fixture=JSON.parse(fs.readFileSync(new URL('../data/source_audits/dec23-page126-exact-2026-12-23.json',import.meta.url),'utf8'));
const read=name=>toObjects(parseCsv(fs.readFileSync(new URL(name,import.meta.url),'utf8'))).map(({__recordIndex,...r})=>r);
function check(f,row,link=getSourceLink){
 if(f.after.record_id==='host-literature2-20261201-061'){
  // The later page range covers both expressly recorded localities, same PDF entrance.
  assert.equal(f.after.reference,'hirowatari-et-al-2021-vespina p. 212');
  assert.deepEqual(row,{...f.after,reference:'hirowatari-et-al-2021-vespina pp. 212-213'});
  assert.equal(link(row.reference),f.url);
  row={...row,reference:f.after.reference};
 }
 assert.deepEqual(row,f.after,f.after.record_id);
 assert.notEqual(f.beforeReference,f.after.reference,f.after.record_id);
 assert.notEqual(f.beforeUrl,f.url,f.after.record_id);
 assert.equal(link(row.reference),f.url,f.after.record_id);
 assert.equal(link(f.beforeReference),f.beforeUrl,f.after.record_id+' old generic/alias remains');
 assert.equal(getReferenceMeta(row.reference).link,f.url);
 assert.equal(getCompactReferenceMeta(row.reference).link,f.url);
 assert.ok(getReferenceMetaList(row.reference).some(x=>x.link===f.url));
 assert.ok(getReferenceMetaList(row.reference,{compact:true}).some(x=>x.link===f.url));
}
test('126 precise original-page references, exact row seal, mirror and individual rollback detection',()=>{
 assert.equal(createHash('sha256').update(JSON.stringify(fixture)).digest('hex'),'758525b8067b369b479577efbffb7819a65d4c071127663053dcccf1958195ea');
 assert.equal(fixture.length,126);
 assert.equal(new Set(fixture.map(f=>f.after.record_id)).size,126);
 const current=read('../normalized_data/hostplants.csv');
 const rows=projectEighthPriorHostRows(current);
 assert.deepEqual(current,read('../public/hostplants.csv'));
 const map=new Map(rows.map(r=>[r.record_id,r]));assert.equal(map.size,rows.length);
 for(const f of fixture){const row=map.get(f.after.record_id);check(f,row);
 if(f.after.record_id==='host-literature2-20261201-061')assert.throws(()=>check(f,f.after),undefined,row.record_id+' page-range rollback');
 assert.throws(()=>check(f,{...row,reference:f.beforeReference}),undefined,row.record_id+' reference rollback');
 assert.throws(()=>check(f,{...row,notes:row.notes+'altered'}),undefined,row.record_id+' unrelated field drift');
 assert.throws(()=>check(f,row,a=>a===row.reference?f.beforeUrl:getSourceLink(a)),undefined,row.record_id+' URL rollback');
 }
});
