import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getSourceLink,getReferenceMeta,getCompactReferenceMeta,getReferenceMetaList} from '../src/utils/sourceLinks.js';
const fixture=JSON.parse(fs.readFileSync(new URL('../data/source_audits/dec23-page101-exact-2026-12-23.json',import.meta.url),'utf8'));
const read=name=>toObjects(parseCsv(fs.readFileSync(new URL(name,import.meta.url),'utf8'))).map(({__recordIndex,...r})=>r);
function check(f,row,link=getSourceLink){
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
test('101 precise original-page references, exact row seal, mirror and individual rollback detection',()=>{
 assert.equal(createHash('sha256').update(JSON.stringify(fixture)).digest('hex'),'37214ccfeb24ff6db13b953860d86fd5aaa5c67232048d02ccdd33ca104143dc');
 assert.equal(fixture.length,101);
 assert.equal(new Set(fixture.map(f=>f.after.record_id)).size,101);
 const rows=read('../normalized_data/hostplants.csv');
 assert.deepEqual(rows,read('../public/hostplants.csv'));
 const map=new Map(rows.map(r=>[r.record_id,r]));assert.equal(map.size,rows.length);
 for(const f of fixture){const row=map.get(f.after.record_id);check(f,row);
 assert.throws(()=>check(f,{...row,reference:f.beforeReference}),undefined,row.record_id+' reference rollback');
 for(const [k,v] of Object.entries(row))assert.throws(()=>check(f,{...row,[k]:v+'__tampered__'}),undefined,row.record_id+' '+k+' drift');
 assert.throws(()=>check(f,row,a=>a===row.reference?f.beforeUrl:getSourceLink(a)),undefined,row.record_id+' URL rollback');
 }
});
