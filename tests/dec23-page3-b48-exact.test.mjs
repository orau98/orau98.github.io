import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getSourceLink,getReferenceMeta,getCompactReferenceMeta,getReferenceMetaList} from '../src/utils/sourceLinks.js';
const fixture=JSON.parse(fs.readFileSync(new URL('../data/source_audits/dec23-page3-b48-exact-2026-12-23.json',import.meta.url),'utf8'));
const read=name=>toObjects(parseCsv(fs.readFileSync(new URL(name,import.meta.url),'utf8'))).map(({__recordIndex,...r})=>r);
function check(f,row,link=getSourceLink){
 assert.deepEqual(row,f.after,f.after.record_id);
 assert.notEqual(f.beforeReference,f.after.reference,f.after.record_id);
 if(f.after.record_id==='host-literature2-20261201-061'){assert.equal(f.beforeUrl,f.url);assert.equal(f.beforeReference,'hirowatari-et-al-2021-vespina p. 212');assert.equal(f.after.reference,'hirowatari-et-al-2021-vespina pp. 212-213');}else assert.notEqual(f.beforeUrl,f.url,f.after.record_id);
 assert.equal(link(row.reference),f.url,f.after.record_id);
 assert.equal(link(f.beforeReference),f.beforeUrl,f.after.record_id+' old generic/alias remains');
 assert.equal(getReferenceMeta(row.reference).link,f.url);
 assert.equal(getCompactReferenceMeta(row.reference).link,f.url);
 assert.ok(getReferenceMetaList(row.reference).some(x=>x.link===f.url));
 assert.ok(getReferenceMetaList(row.reference,{compact:true}).some(x=>x.link===f.url));
}
test('3 precise original-page references, exact row seal, mirror and individual rollback detection',()=>{
 assert.equal(createHash('sha256').update(JSON.stringify(fixture)).digest('hex'),'1a68c3fd5d48615a8e19f5065f4bb1ae0c3cdfd213d9e7be9973bb5af74e547b');
 assert.equal(fixture.length,3);
 assert.equal(new Set(fixture.map(f=>f.after.record_id)).size,3);
 const rows=read('../normalized_data/hostplants.csv');
 assert.deepEqual(rows,read('../public/hostplants.csv'));
 const map=new Map(rows.map(r=>[r.record_id,r]));assert.equal(map.size,rows.length);
 for(const f of fixture){const row=map.get(f.after.record_id);check(f,row);
 assert.throws(()=>check(f,{...row,reference:f.beforeReference}),undefined,row.record_id+' reference rollback');
 for(const [k,v] of Object.entries(row))assert.throws(()=>check(f,{...row,[k]:v+'__tampered__'}),undefined,row.record_id+' '+k+' drift');
 if(f.beforeUrl!==f.url)assert.throws(()=>check(f,row,a=>a===row.reference?f.beforeUrl:getSourceLink(a)),undefined,row.record_id+' URL rollback');
 }
});
