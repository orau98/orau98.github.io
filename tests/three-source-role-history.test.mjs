import test from 'node:test';
import {beforeButterflyLarvaeRaw} from '../scripts/lib/shirozuHara.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getObservationRegion,getObservationTypeCategory} from '../src/utils/observationType.js';
import {readThreeSourceRole,projectThreeSourceRoleRaw,projectThreeSourceRoleRows} from '../scripts/lib/threeSourceRoleHistory.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const file='normalized_data/hostplants.csv';
const read=x=>fs.readFileSync(new URL('../'+x,import.meta.url));
const parse=b=>{const p=Papa.parse(b.toString(),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
test('exact three role corrections preserve physical and logical predecessor, reject every altered successor',()=>{
 const f=readThreeSourceRole(),live=beforeButterflyLarvaeRaw(file,read(file),{strict:true}),liveRows=parse(live);
 assert.equal(sha(live),f.afterSHA);
 assert.deepEqual(read('public/hostplants.csv'),read(file));
 assert.deepEqual(beforeButterflyLarvaeRaw('public/hostplants.csv',read('public/hostplants.csv'),{strict:true}),live);
 const prior=projectThreeSourceRoleRaw(file,live,{strict:true});
 assert.equal(sha(prior),f.beforeSHA);
 assert.deepEqual(projectThreeSourceRoleRaw('public/hostplants.csv',read('public/hostplants.csv'),{strict:true}),prior);
 const priorRows=projectThreeSourceRoleRows(liveRows,'hostplants',{strict:true});
 assert.deepEqual(priorRows,parse(prior));
 assert.equal(priorRows.length,liveRows.length);
 const changed=liveRows.filter((r,i)=>!Object.keys(r).every(k=>r[k]===priorRows[i][k])).map(r=>r.record_id).sort();
 assert.deepEqual(changed,f.changes.map(c=>c.id).sort());
 assert.deepEqual(projectThreeSourceRoleRaw(file,prior,{strict:true}),prior);
 assert.deepEqual(projectThreeSourceRoleRows(priorRows,'hostplants',{strict:true}),priorRows);
 for(const c of f.changes){
  const bad=Buffer.from(live.toString().replace(c.rawAfterLine,c.rawBeforeLine));
  assert.throws(()=>projectThreeSourceRoleRaw(file,bad,{strict:true}));
  const partial=[...liveRows];partial[c.index-1]=c.before;
  assert.throws(()=>projectThreeSourceRoleRows(partial,'hostplants',{strict:true}));
  assert.equal(projectThreeSourceRoleRaw(file,bad),bad);
  assert.equal(projectThreeSourceRoleRows(partial,'hostplants'),partial);
 }
 assert.throws(()=>projectThreeSourceRoleRaw(file,Buffer.concat([live,Buffer.from('\n')]),{strict:true}));
 assert.throws(()=>projectThreeSourceRoleRows(liveRows.slice(1),'hostplants',{strict:true}));
 assert.throws(()=>projectThreeSourceRoleRows([...liveRows,liveRows[0]],'hostplants',{strict:true}));
 const unrelated=[...liveRows];unrelated[0]={...unrelated[0],notes:unrelated[0].notes+'tamper'};
 assert.throws(()=>projectThreeSourceRoleRows(unrelated,'hostplants',{strict:true}));
});

test('corrected roles keep collection records out of confirmed feeding, retain overseas region and leave uncertain Oberea held',()=>{
 const records=readThreeSourceRole().changes.map(c=>normalizeHostRecord(c.after));
 assert.deepEqual(records.map(getPlantRecordRole),['collection','collection','host']);
 assert.equal(getObservationRegion(records[2].observationType),'overseas');
 assert.equal(getObservationTypeCategory(records[2].observationType),'unknown');
 const held=parse(read(file)).find(r=>r.record_id==='hostplant-kamikiri-audit-20260625-0314');
 const hold=JSON.parse(read('data/source_audits/kamikiri-residual10-original-condition-2026-12-23.json')).holds.find(r=>r.id===held.record_id);
 assert.deepEqual(held,hold.before);
 assert.match(hold.reason,/表示設計別gate/);
});
