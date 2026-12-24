import {projectOpogona6PriorCsv} from './helpers/opogona6-successor.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {projectButterfly27PriorCsv,butterfly27Fixture as f} from './helpers/butterfly27-single-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const rows=s=>toObjects(parseCsv(s)).map(({__recordIndex,...r})=>r);
test('27 source-specific butterfly fields, exact 2 preference-only holds, no other row or relation altered',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));
 const before=projectButterfly27PriorCsv(raw),old=rows(before),all=rows(projectOpogona6PriorCsv(raw)),map=new Map(f.rows.map(z=>[z.before.record_id,z]));
 assert.equal(f.rows.length,29);assert.equal(map.size,29);assert.equal(f.changed_row_count,27);assert.equal(f.changed_field_count,28);assert.equal(old.length,all.length);
 let count=0;for(let i=0;i<old.length;i++){const a=old[i],b=all[i],z=map.get(a.record_id);
  if(!z||z.independent_status==='hold')assert.deepEqual(a,b);
  else {assert.deepEqual(a,z.before);assert.deepEqual(b,z.after);count++;
   assert.deepEqual(Object.keys(a).filter(k=>a[k]!==b[k]),z.changedFields);
   assert.equal(getPlantRecordRole(normalizeHostRecord(a)),getPlantRecordRole(normalizeHostRecord(b)));
  }
 }
 assert.equal(count,27);assert.throws(()=>projectButterfly27PriorCsv(before));
 const parsed=parseCsv(raw),objs=toObjects(parsed);for(const z of f.rows){
  const row=objs.find(r=>r.record_id===z.before.record_id);
  for(const k of Object.keys(z.before))assert.throws(()=>projectButterfly27PriorCsv(applyEdits(raw,parsed.records,[{recordIndex:row.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:row[k]+'tamper'}])));
 }
});
