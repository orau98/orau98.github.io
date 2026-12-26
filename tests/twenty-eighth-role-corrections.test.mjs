import { projectJournalPriorRaw } from '../scripts/lib/journalSourceHistory.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {readRole15Audit,projectRole15PriorRaw,projectRole15PriorRows} from '../scripts/lib/role15History.mjs';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';

const audit=readRole15Audit();
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url));
const sha=b=>createHash('sha256').update(b).digest('hex');
const parse=b=>{const result=Papa.parse(b.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(result.errors,[]);return result.data;};
const rowHash=r=>sha(JSON.stringify(Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]]))));
const roles=rows=>{
 const map=new Set();
 for(const r of rows){const role=getPlantRecordRole(normalizeHostRecord(r));if(role==='host'||role==='flower')map.add(JSON.stringify([role,r.insect_id,r.plant_name]));}
 return map;
};
test('15 exact primary-source role corrections preserve every other physical row and record',()=>{
 const latest=read('normalized_data/hostplants.csv'); assert.deepEqual(latest,read('public/hostplants.csv'));
 const raw=projectJournalPriorRaw(latest,'hostplants',{strict:true});
 assert.equal(sha(raw),audit.after_sha256);
 const priorRaw=projectRole15PriorRaw(raw,'hostplants',{strict:true});
 assert.equal(sha(priorRaw),audit.before_sha256);
 const curr=parse(raw),prior=parse(priorRaw);assert.equal(curr.length,21909);assert.equal(prior.length,curr.length);
 assert.deepEqual(projectRole15PriorRows(curr,'hostplants',{strict:true}),prior);
 assert.deepEqual(projectRole15PriorRows(prior,'hostplants',{strict:true}),prior);
 assert.deepEqual(projectRole15PriorRaw(priorRaw,'hostplants',{strict:true}),priorRaw);
 const ids=curr.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(prior[i])).map(r=>r.record_id).sort();
 assert.deepEqual(ids,audit.rows.map(r=>r.id).sort()); assert.equal(ids.length,15);
 for(const row of audit.rows){assert.deepEqual(curr[row.index-1],row.after);assert.deepEqual(prior[row.index-1],row.before);
  assert.equal(rowHash(row.before),row.before_sha);assert.equal(rowHash(row.after),row.after_sha);
  assert.ok(Object.keys(row.after).filter(k=>row.before[k]!==row.after[k]).every(k=>['observation_type','plant_part','life_stage','notes'].includes(k)));
 }
 assert.throws(()=>projectRole15PriorRaw(Buffer.concat([raw,Buffer.from('\n')]),'hostplants',{strict:true}));
 assert.throws(()=>projectRole15PriorRows([...curr,curr[0]],'hostplants',{strict:true}));
 for(const row of audit.rows){
  const partial=curr.map((r,i)=>i===row.index-1?row.before:r);
  assert.throws(()=>projectRole15PriorRows(partial,'hostplants',{strict:true}));
 }
});
test('approved source roles retain unknown life stage and never inflate food relations',()=>{
 const after=parse(projectJournalPriorRaw(read('normalized_data/hostplants.csv'),'hostplants',{strict:true}));
 const before=projectRole15PriorRows(after,'hostplants',{strict:true});
 let flowers=0;
 for(const {after:r} of audit.rows){const n=normalizeHostRecord(r);const role=getPlantRecordRole(n);
  if(r.observation_type==='訪花'){flowers++;assert.equal(role,'flower',r.record_id);assert.equal(n.lifeStage,'');}
  else if(r.record_id==='hostplant-901986'){assert.equal(role,'collection');assert.equal(n.lifeStage,'');assert.equal(n.plantPart,'');}
  else {assert.equal(role,'host',r.record_id);assert.equal(n.plantPart,'');}
 }
 assert.equal(flowers,11);
 const a=roles(after),b=roles(before);
 const deleted=[...b].filter(k=>!a.has(k)).map(k=>JSON.parse(k)).sort();
 const added=[...a].filter(k=>!b.has(k)).map(k=>JSON.parse(k)).sort();
 assert.deepEqual(deleted,audit.expectedMap.hostRemove.map(r=>['host',...r]).sort());
 assert.deepEqual(added,audit.expectedMap.flowerAdd.map(r=>['flower',...r]).sort());
});
