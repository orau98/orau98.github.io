import {projectPage104Predecessor} from './helpers/page104-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getSourceLink,getReferenceMeta,getCompactReferenceMeta,getReferenceMetaList} from '../src/utils/sourceLinks.js';
const fixture=JSON.parse(fs.readFileSync(new URL('../data/source_audits/dec23-page104-exact-2026-12-23.json',import.meta.url),'utf8'));
const read=name=>toObjects(parseCsv(fs.readFileSync(new URL(name,import.meta.url),'utf8'))).map(({__recordIndex,...r})=>r);
function check(f,row,link=getSourceLink){
 assert.deepEqual(row,f.after,f.after.record_id);
 if(f.urlOnly){assert.equal(f.beforeReference,f.after.reference,f.after.record_id);assert.equal(f.sourceKey,'pogue-schaefer-2007-lymantria');assert.match(f.after.record_id,/^host-refcheck-pogue-schaefer-2007-lymantria-[123]$/);}
 else assert.notEqual(f.beforeReference,f.after.reference,f.after.record_id);
 assert.notEqual(f.beforeUrl,f.url,f.after.record_id);
 assert.equal(link(row.reference),f.url,f.after.record_id);
 if(!f.urlOnly)assert.equal(link(f.beforeReference),f.beforeUrl,f.after.record_id+' old generic/alias remains');
 assert.equal(getReferenceMeta(row.reference).link,f.url);
 assert.equal(getCompactReferenceMeta(row.reference).link,f.url);
 assert.ok(getReferenceMetaList(row.reference).some(x=>x.link===f.url));
 assert.ok(getReferenceMetaList(row.reference,{compact:true}).some(x=>x.link===f.url));
}
test('104 precise original-page references, exact row seal, mirror and individual rollback detection',()=>{
 assert.equal(createHash('sha256').update(JSON.stringify(fixture)).digest('hex'),'0eef2f7c7bddbb381bf2c9dc9a6d38109250b84a50a880f7d131705519207ab4');
 assert.equal(fixture.length,104);
 assert.equal(fixture.filter(f=>f.urlOnly).length,3);
 assert.equal(new Set(fixture.map(f=>f.after.record_id)).size,104);
 const rows=read('../normalized_data/hostplants.csv');
 assert.deepEqual(rows,read('../public/hostplants.csv'));
 const map=new Map(rows.map(r=>[r.record_id,r]));assert.equal(map.size,rows.length);
 for(const f of fixture){const row=map.get(f.after.record_id);check(f,row);
 if(!f.urlOnly)assert.throws(()=>check(f,{...row,reference:f.beforeReference}),undefined,row.record_id+' reference rollback');
 for(const [k,v] of Object.entries(row))assert.throws(()=>check(f,{...row,[k]:v+'__tampered__'}),undefined,row.record_id+' '+k+' drift');
 assert.throws(()=>check(f,row,a=>a===row.reference?f.beforeUrl:getSourceLink(a)),undefined,row.record_id+' URL rollback');
 }
});

test('historical page projection accepts only 67 exact successors, rejects rollback and every field drift',()=>{
 const targets=fixture.filter(x=>['sayabane-12-suzuki-minami-masuoka-2013-cleoporus','sayabane-17-suzuki-2015-basilepta'].includes(x.sourceKey)||['host-society-journals-20261124-030','host-society-journals-20261124-031','host-society-journals-20261124-034'].includes(x.after.record_id));
 assert.equal(targets.length,67);
 for(const f of targets){const before={...f.after,reference:f.beforeReference};assert.deepEqual(projectPage104Predecessor(f.after),before);assert.throws(()=>projectPage104Predecessor(before));for(const [k,v] of Object.entries(f.after)){if(k!=='record_id')assert.throws(()=>projectPage104Predecessor({...f.after,[k]:v+'__tampered__'}),undefined,k);}}
 const unrelated=fixture.find(x=>!targets.includes(x));assert.equal(projectPage104Predecessor(unrelated.after),unrelated.after);
});
