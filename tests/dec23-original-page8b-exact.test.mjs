import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getSourceLink,getReferenceMeta,getCompactReferenceMeta,getReferenceMetaList} from '../src/utils/sourceLinks.js';
const fixture=JSON.parse(fs.readFileSync(new URL('../data/source_audits/dec23-original-page8b-exact-2026-12-23.json',import.meta.url),'utf8'));
const read=name=>toObjects(parseCsv(fs.readFileSync(new URL(name,import.meta.url),'utf8'))).map(({__recordIndex,...r})=>r);
// A later original-image leaf-part correction retains this earlier page-only seal.
const laterRaw=fs.readFileSync(new URL('../data/source_audits/prey-residual9-original-2026-12-23.json',import.meta.url));
assert.equal(createHash('sha256').update(laterRaw).digest('hex'),'c8ec877ee1ea025311e125e1d2789258a192034b96365d67510a1272e7bd983f');
const later=JSON.parse(laterRaw).changes.find(c=>c.id==='host-literature2-20261201-022');
function check(f,row,link=getSourceLink){
 if(f.after.record_id==='host-literature2-20261201-022'){
  assert.deepEqual(later.before,f.after);
  assert.deepEqual({...later.before,plant_part:'葉'},later.after);
  assert.deepEqual(row,later.after);
  row={...row,plant_part:later.before.plant_part};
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
test('8 additional precise original-page references, exact row seal, mirror and individual rollback detection',()=>{
 assert.equal(createHash('sha256').update(JSON.stringify(fixture)).digest('hex'),'f4a3080c6977948dc67d2b9eb79e392aea02037f8641f9b41ee45dd5e62d708c');
 assert.equal(fixture.length,8);
 assert.equal(new Set(fixture.map(f=>f.after.record_id)).size,8);
 const rows=read('../normalized_data/hostplants.csv');
 assert.deepEqual(rows,read('../public/hostplants.csv'));
 const map=new Map(rows.map(r=>[r.record_id,r]));assert.equal(map.size,rows.length);
 for(const f of fixture){const row=map.get(f.after.record_id);check(f,row);
 assert.throws(()=>check(f,{...row,reference:f.beforeReference}),undefined,row.record_id+' reference rollback');
 assert.throws(()=>check(f,{...row,notes:row.notes+'altered'}),undefined,row.record_id+' unrelated field drift');
 assert.throws(()=>check(f,row,a=>a===row.reference?f.beforeUrl:getSourceLink(a)),undefined,row.record_id+' URL rollback');
 }
});
