import {projectSourceAdditionsPriorRaw} from './helpers/twenty-second-source-additions-successor.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {sourceRoles,projectSourceRolesPriorRaw,projectSourceRolesPriorRows} from './helpers/twenty-first-source-role-successor.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url));
const rows=raw=>{const p=Papa.parse(raw.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const canon=r=>JSON.stringify(r,Object.keys(r).sort());
test('154 exact source-scoped refinements preserve all unrelated rows and taxon/plant identity',()=>{
 assert.equal(sourceRoles.parent_tree_expected,'251adc55464659bf87d0a3b68b2f843ac782ee9a');
 assert.equal(sourceRoles.tables.hostplants.rows.length,144);
 assert.equal(sourceRoles.tables.general_notes.rows.length,10);
 let noteFormatAdjustments=0;
 for(const [table,f] of Object.entries(sourceRoles.tables)){
  const current=read('normalized_data/'+table+'.csv');assert.deepEqual(current,read('public/'+table+'.csv'));const raw=projectSourceAdditionsPriorRaw(current,table,{strict:true});assert.equal(sha(raw),f.after_sha256);
  const pred=projectSourceRolesPriorRaw(raw,table,{strict:true});assert.equal(sha(pred),f.before_sha256);
  const curr=rows(raw),prev=rows(pred);assert.equal(curr.length,f.after_count);assert.equal(prev.length,f.before_count);assert.equal(prev.length,curr.length);
  assert.deepEqual(projectSourceRolesPriorRows(curr,table),prev);
  const m=new Map(f.rows.map(r=>[r.id,r])); assert.equal(m.size,f.rows.length);
  assert.deepEqual(curr,prev.map(r=>m.get(r.record_id)?.after??r));
  for(const r of f.rows){
   assert.equal(sha(canon(r.before)),r.before_sha);assert.equal(sha(canon(r.after)),r.after_sha);
   assert.deepEqual(curr[r.after_index-1],r.after);
   for(const k of ['record_id','insect_id','reference'])assert.equal(r.before[k],r.after[k]);
   if(table==='hostplants'){
    assert.equal(r.before.plant_name,r.after.plant_name);assert.equal(r.before.plant_family,r.after.plant_family);
    assert.equal(r.before.observation_type,'野外（国内）');assert.equal(r.after.observation_type,'文献');
   }
   if(r.approved_original_after){
    noteFormatAdjustments++;assert.equal(r.id,'hostplant-hhb-audit-20260712-0094');
    assert.equal(sha(canon(r.approved_original_after)),r.approved_original_after_sha);
    assert.deepEqual(r.after,{...r.approved_original_after,notes:r.approved_original_after.notes.replace('撮影地・野外 / 飼育条件','撮影地・野外または飼育条件')});
   }
  }
  assert.throws(()=>projectSourceRolesPriorRaw(Buffer.concat([raw,Buffer.from('\n')]),table,{strict:true}));
 }
 assert.equal(noteFormatAdjustments,1);
});
