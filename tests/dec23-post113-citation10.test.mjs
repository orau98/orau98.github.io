import {projectPages126Record} from './helpers/pages126-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getReferenceMeta,getCompactReferenceMeta,getReferenceMetaList} from '../src/utils/sourceLinks.js';
const bytes=fs.readFileSync(new URL('../data/source_audits/dec23-post113-citation10-2026-12-23.json',import.meta.url));
const {edits}=JSON.parse(bytes);
const read=p=>toObjects(parseCsv(fs.readFileSync(new URL(p,import.meta.url),'utf8'))).map(({__recordIndex,...r})=>r);
const split=x=>String(x||'').split(/[;；]/).map(s=>s.trim()).filter(Boolean);
const check=(e,row,meta=getReferenceMeta,compact=getCompactReferenceMeta)=>{
 assert.deepEqual(row,e.afterRow);
 assert.deepEqual({...e.beforeRow,reference:e.afterRow.reference},e.afterRow);
 assert.ok(split(row.reference).includes(e.afterAtom));
 assert.deepEqual(meta(e.afterAtom),e.afterMeta);
 assert.deepEqual(compact(e.afterAtom),e.afterCompact);
};
test('ten original citation successors after B113 remain exact and mirrors match',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'834714748c105b3ea345a3e3ac93469c2a876bf3036c20b5fd64982cbc09e710');
 assert.equal(edits.length,10);assert.equal(new Set(edits.map(e=>e.afterRow.record_id)).size,10);
 assert.equal(edits.filter(e=>e.beforeAtom!==e.afterAtom).length,4);
 assert.equal(edits.filter(e=>e.beforeMeta.link!==e.afterMeta.link).length,6);
 assert.equal(edits.filter(e=>e.beforeMeta.link===e.afterMeta.link).length,4);
 const rows={};
 for(const t of ['hostplants','general_notes']){
   const rs=read('../normalized_data/'+t+'.csv');
   assert.deepEqual(rs,read('../public/'+t+'.csv'));
   rows[t]=new Map(rs.map(r=>[r.record_id,r]));
   assert.equal(rows[t].size,rs.length);
 }
 for(const e of edits){
   const actual=rows[e.table].get(e.afterRow.record_id);
   const row=e.afterRow.record_id==='host-ndl-literature-20261125-011'?projectPages126Record(actual):actual;
   check(e,row);
   assert.ok(getReferenceMetaList(row.reference).some(m=>m.link===e.afterMeta.link&&m.displayLabel===e.afterMeta.displayLabel));
   assert.ok(getReferenceMetaList(row.reference,{compact:true}).some(m=>JSON.stringify(m)===JSON.stringify(e.afterCompact)));
   if(e.beforeAtom!==e.afterAtom)assert.throws(()=>check(e,e.beforeRow));
   assert.throws(()=>check(e,row,x=>x===e.afterAtom?e.beforeMeta:getReferenceMeta(x)));
   assert.throws(()=>check(e,row,x=>x===e.afterAtom?{...e.afterMeta,link:null}:getReferenceMeta(x)));
   assert.throws(()=>check(e,row,getReferenceMeta,x=>x===e.afterAtom?e.beforeCompact:getCompactReferenceMeta(x)));
   const field=e.table==='hostplants'?'notes':'content';
   assert.throws(()=>check(e,{...row,[field]:row[field]+' changed'}));
 }
});

test('the sole later-page successor in the post113 ledger retains the complete historical row',()=>{
 const id='host-ndl-literature-20261125-011';
 const old=edits.find(e=>e.afterRow.record_id===id).afterRow;
 const current=read('../normalized_data/hostplants.csv').find(r=>r.record_id===id);
 assert.deepEqual(projectPages126Record(current),old);
 assert.throws(()=>projectPages126Record(old));
 for(const [field,value] of Object.entries(current)){
   if(field==='record_id'){assert.notDeepEqual(projectPages126Record({...current,[field]:value+'__tampered__'}),old);continue;} // unrelated IDs cannot match the sealed row
   assert.throws(()=>projectPages126Record({...current,[field]:value+'__tampered__'}));
 }
});
