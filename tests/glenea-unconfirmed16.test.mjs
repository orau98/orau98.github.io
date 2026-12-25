import {projectSigeruiPriorCsv} from './helpers/tominaga2020-sigerui-successor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getPlantUsage} from '../scripts/lib/plantUsage.mjs';
import {getCollectionPresentation,getCollectionRecordLabel} from '../src/utils/plantCollectionPresentation.js';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {glenea16,projectGleneaPredecessor} from '../scripts/lib/gleneaUnconfirmedHistory.mjs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const rows=p=>toObjects(parseCsv(read(p))).map(({__recordIndex,...r})=>r);
const hosts=rows('../normalized_data/hostplants.csv');
const rowsFromPriorHost=toObjects(parseCsv(projectSigeruiPriorCsv(read('../normalized_data/hostplants.csv'))));
const insects=rows('../normalized_data/insects.csv');
const map=new Map(hosts.map(r=>[r.record_id,r]));
const fixture=JSON.parse(read('../data/source_audits/glenea-adult-traces-unconfirmed16-2026-12-23.json'));
const mismatch=(row,c)=>!row||JSON.stringify(row)!==JSON.stringify(c.after);
const normalized=row=>({name:row.plant_name,observationType:row.observation_type,lifeStage:row.life_stage,plantPart:row.plant_part,reference:row.reference,notes:row.notes});
test('all sixteen exact new associations preserve IDs/plants/citations and old citation predicate; every field tamper or rollback rejected',()=>{
 assert.equal(read('../normalized_data/hostplants.csv'),read('../public/hostplants.csv'));
 assert.equal(glenea16.length,16);
 for(const c of glenea16){
  assert.deepEqual(map.get(c.id),c.after,c.id);
  assert.deepEqual(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]),['observation_type','life_stage','notes']);
  assert.equal(c.before.life_stage,'幼虫');assert.equal(c.after.life_stage,'');
  assert.equal(getPlantRecordRole(normalized(c.before)),'host');assert.equal(getPlantRecordRole(normalized(c.after)),'collection');
  assert.deepEqual(projectGleneaPredecessor(c.after),c.before);
  assert.deepEqual(projectGleneaPredecessor({...c.after,__recordIndex:123}),{...c.before,__recordIndex:123});
  assert.equal(mismatch(c.before,c),true);
  for(const key of Object.keys(c.after)){
   const tampered={...c.after,[key]:c.after[key]+'x'};
   assert.deepEqual(projectGleneaPredecessor(tampered),tampered);
   assert.equal(mismatch(tampered,c),true);
  }
 }
 assert.deepEqual(map.get(fixture.hold[0].id),fixture.hold[0].before);
 for(const id of fixture.retain){assert.equal(getPlantRecordRole(normalized(map.get(id))),'host');assert.equal(map.get(id).life_stage,'成虫');}
 const earlier=JSON.parse(read('../data/source_audits/dec23-exact-citation188-2026-12-23.json'));
 const old=new Map(earlier.rekeys.map(c=>[c.after.record_id,c.after]));
 for(const c of glenea16)assert.deepEqual(old.get(c.id),c.before,c.id);
});
test('only 16 record roles change and 15 distinct feeding pairs leave host/network/quiz data; independent feeding stays',()=>{
 const targets=new Map(glenea16.map(c=>[c.id,c]));
 const old=hosts.map(r=>targets.get(r.record_id)?.before||r);
 const archive=JSON.parse(read('../data/source_audits/hostplant-duplicate-archive2-2026-12-23.json'));
 assert.deepEqual(archive.changes.map(c=>c.retired.record_id),['hostplant-905931','hostplant-905936']);
 for(const c of archive.changes)assert.ok(!map.has(c.retired.record_id));
 assert.equal(rowsFromPriorHost.length+archive.changes.length,22082);
 assert.equal(hosts.filter(r=>r.insect_id==="species-22707").length,0);
 for (const id of ["host-kamikiri-comprehensive-0a08e797a5f700", "host-kamikiri-comprehensive-1c46f119a1ee41", "host-kamikiri-comprehensive-2d4794d085e776", "host-kamikiri-comprehensive-3f64e65ba4bd14"]) assert.equal(hosts.find(r=>r.record_id===id),undefined);
 const roles=hosts.filter((r,i)=>getPlantRecordRole(normalized(r))!==getPlantRecordRole(normalized(old[i]))).map(r=>r.record_id);
 assert.deepEqual(new Set(roles),new Set(targets.keys()));
 const ids=new Set(glenea16.map(c=>c.after.insect_id));
 const subset=insects.filter(r=>ids.has(r.insect_id));
 const standard=data=>Object.values(convertNormalizedDataToStandardFormat(subset,data.filter(r=>ids.has(r.insect_id)),[])).flat();
 const a=standard(old),b=standard(hosts);
 let removed=0;
 for(const x of a){
  const y=b.find(r=>r.id===x.id);
  const normalize=name=>String(name).replace(/（[^）]*科）$/,'');
  const before=getPlantUsage(x,normalize),after=getPlantUsage(y,normalize);
  const expected=glenea16.filter(c=>c.after.insect_id===x.id).map(c=>c.after.plant_name);
  for(const name of expected){
   assert(after.collectionPlants.includes(name),name);
   if(name==='ノブドウ'&&x.id==='species-22995'){assert(after.hostPlants.includes(name));}
   else {assert(before.hostPlants.includes(name));assert(!after.hostPlants.includes(name),name);removed++;}
  }
  assert.deepEqual(after.flowerPlants,before.flowerPlants);
  assert.deepEqual(after.deadLeafPlants,before.deadLeafPlants);
 }
 assert.equal(removed,15);
 const other=map.get('host-kamikiri-comprehensive-4b349ee2a5ff2d');
 assert.equal(getPlantRecordRole(normalized(other)),'host');
 assert.equal(other.plant_name,'ノブドウ');
 const record={observationType:'摂食未確認'};
 assert.equal(getCollectionRecordLabel(record,'ja'),'摂食未確認');assert.equal(getCollectionRecordLabel(record,'en'),'Feeding unconfirmed');
 assert.match(getCollectionPresentation('ja',[record]).qualifier,/確認した記録ではありません/);
 assert.match(getCollectionPresentation('en',[record]).qualifier,/do not establish feeding/);
 assert.match(getCollectionPresentation('ja',[{observationType:'産卵植物'}]).qualifier,/採集・産卵/);
 assert.match(getCollectionPresentation('en',[{observationType:'採集植物'}]).qualifier,/collection records/);
});
