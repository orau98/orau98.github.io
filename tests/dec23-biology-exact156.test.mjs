import {projectSourceRolesPriorRows} from './helpers/twenty-first-source-role-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getReferenceMetaList} from '../src/utils/sourceLinks.js';
const bytes=fs.readFileSync(new URL('../data/source_audits/dec23-biology-exact156-2026-12-23.json',import.meta.url));
const ledger=JSON.parse(bytes);
const {entries,additions}=ledger;
const read=p=>toObjects(parseCsv(fs.readFileSync(new URL(p,import.meta.url),'utf8'))).map(({__recordIndex,...row})=>row);
const liveRows=read('../normalized_data/hostplants.csv');
const rows=projectSourceRolesPriorRows(liveRows,'hostplants');
const m=new Map(rows.map(row=>[row.record_id,row]));
// Only the source-page atom for N75 ALNI is advanced; its biological correction remains sealed.
const nobuchiBytes=fs.readFileSync(new URL('../data/source_audits/dec23-nobuchi-372-pages-2026-12-23.json',import.meta.url));
assert.equal(createHash('sha256').update(nobuchiBytes).digest('hex'),'98c017498dc14d3ebeaef3205a9ae050136e26fdd856afdc65126d51966c5d6b');
const nobuchiSuccessors=JSON.parse(nobuchiBytes).exactRows.filter(r=>r.record_id==='hostplant-SC-N75-ALNI-01');assert.equal(nobuchiSuccessors.length,1);
const nobuchiSuccessor=nobuchiSuccessors[0];
function expectedCurrent(after){
 if(after.record_id!==nobuchiSuccessor.record_id) return after;
 assert.deepEqual(nobuchiSuccessor,{...after,reference:nobuchiSuccessor.reference});
 assert.notEqual(after.reference,nobuchiSuccessor.reference);
 return nobuchiSuccessor;
}
function check(map){
 for(const {before,after} of entries){
   assert.equal(before.record_id,after.record_id);
   assert.notDeepEqual(before,after,after.record_id);
   assert.deepEqual(map.get(after.record_id),expectedCurrent(after),after.record_id);
 }
 for(const row of additions){
   assert.deepEqual(map.get(row.record_id),row,row.record_id);
   assert.ok(getReferenceMetaList(row.reference).every(x=>x.link),row.record_id);
 }
}
test('137 exact original-source biological corrections and 19 original-source additions, sealed mirror and all columns',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'4a161601c871d3f60ffe2b0d1053c450be5ffc7eaa97ba2409b239cf0aa31112');
 assert.equal(entries.length,137);assert.equal(additions.length,19);
 assert.equal(new Set([...entries.map(x=>x.after.record_id),...additions.map(x=>x.record_id)]).size,156);
 assert.deepEqual(liveRows,read('../public/hostplants.csv'));
 assert.equal(m.size,rows.length);
 check(m);
});
test('each original-source successor or addition rejects reversion, absence, and unrelated field changes',()=>{
 const map=new Map(m);
 for(const {before,after} of entries){
   const id=after.record_id;map.set(id,before);assert.throws(()=>check(map),undefined,id);
   map.delete(id);assert.throws(()=>check(map),undefined,id);
   const current=expectedCurrent(after);
   for(const k of Object.keys(current)){
      map.set(id,{...current,[k]:current[k]+' altered'});assert.throws(()=>check(map),undefined,id+' '+k);
   }
   map.set(id,expectedCurrent(after));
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

test('N75 ALNI exact citation successor is required; historical biological correction remains intact',()=>{
 const map=new Map(m);
 const old=entries.find(x=>x.after.record_id===nobuchiSuccessor.record_id).after;
 assert.deepEqual(nobuchiSuccessor,{...old,reference:nobuchiSuccessor.reference});
 map.set(nobuchiSuccessor.record_id,old);assert.throws(()=>check(map));
 map.set(nobuchiSuccessor.record_id,nobuchiSuccessor);check(map);
});
