import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getReferenceMetaList} from '../src/utils/sourceLinks.js';
const bytes=fs.readFileSync(new URL('../data/source_audits/dec23-biology-exact157-2026-12-23.json',import.meta.url));
const ledger=JSON.parse(bytes);
const {entries,additions}=ledger;
const read=p=>toObjects(parseCsv(fs.readFileSync(new URL(p,import.meta.url),'utf8'))).map(({__recordIndex,...row})=>row);
const rows=read('../normalized_data/hostplants.csv');
const m=new Map(rows.map(row=>[row.record_id,row]));
function check(map){
 for(const {before,after} of entries){
   assert.equal(before.record_id,after.record_id);
   assert.notDeepEqual(before,after,after.record_id);
   assert.deepEqual(map.get(after.record_id),after,after.record_id);
 }
 for(const row of additions){
   assert.deepEqual(map.get(row.record_id),row,row.record_id);
   assert.ok(getReferenceMetaList(row.reference).every(x=>x.link),row.record_id);
 }
}
test('138 exact original-source biological corrections and 19 original-source additions, sealed mirror and all columns',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'16c55b79ab268c8ef209bd8281a0334f70980b6ef1681ed8b5f945ab71a92d33');
 assert.equal(entries.length,138);assert.equal(additions.length,19);
 assert.equal(new Set([...entries.map(x=>x.after.record_id),...additions.map(x=>x.record_id)]).size,157);
 assert.deepEqual(rows,read('../public/hostplants.csv'));
 assert.equal(m.size,rows.length);
 check(m);
});
test('each original-source successor or addition rejects reversion, absence, and unrelated field changes',()=>{
 const map=new Map(m);
 for(const {before,after} of entries){
   const id=after.record_id;map.set(id,before);assert.throws(()=>check(map),undefined,id);
   map.delete(id);assert.throws(()=>check(map),undefined,id);
   for(const k of Object.keys(after)){
      map.set(id,{...after,[k]:after[k]+' altered'});assert.throws(()=>check(map),undefined,id+' '+k);
   }
   map.set(id,after);
 }
 for(const row of additions){
   const id=row.record_id;map.delete(id);assert.throws(()=>check(map),undefined,id);
   for(const k of Object.keys(row)){map.set(id,{...row,[k]:row[k]+' altered'});assert.throws(()=>check(map),undefined,id+' '+k);}
   map.set(id,row);
 }
 check(map);
});

test('four original Shinoda records resolve to the precise evidentiary table pages',()=>{
 const precise={
  'host-shinoda-1991-h369-yabutsuruazuki':3,
  'host-shinoda-1991-h369-noazuki':3,
  'host-shinoda-1991-h369-yabumame':4,
  'host-shinoda-1991-h369-kuzu':4,
 };
 for(const [id,page] of Object.entries(precise)){
  const meta=getReferenceMetaList(m.get(id).reference);
  assert.equal(meta.length,1,id);
  assert.equal(meta[0].link,'https://www.jstage.jst.go.jp/article/aez1966/26/1/26_1_91/_pdf/-char/en#page='+page,id);
 }
});
