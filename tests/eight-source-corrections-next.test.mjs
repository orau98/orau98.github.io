import { projectJournalPriorFile } from '../scripts/lib/journalSourceHistory.mjs';
import {projectI4PriorRaw} from '../scripts/lib/i4History.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {projectN8PriorRaw} from '../scripts/lib/n8NextHistory.mjs';
import {readH8Audit,projectH8PriorRaw,projectH8PriorRows} from '../scripts/lib/h8History.mjs';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {getPlantRecordRole,buildFlowerVisitMap} from '../src/utils/flowerVisitPlants.js';
import {getFoodWebPlantRole} from '../src/utils/foodWebRelations.js';
import {getQuizHostPlantRecords} from '../src/utils/quiz.js';
import {getDetailHostNames} from '../src/utils/relatedInsects.js';
import {buildInsectStructuredData} from '../src/utils/speciesStructuredData.js';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {buildHostPlantDataset,buildFlowerVisitPlantDataset,collectPlantPageNames} from '../scripts/lib/dataLiteBuilders.mjs';
import {mergePlantEntries} from '../src/utils/plantListMerge.js';
import {getCollectionPlantList,getCollectionInsectList} from '../src/utils/plantCollectionPresentation.js';
import {collectionMetaRecordsForPlant} from '../scripts/lib/collectionMeta.mjs';
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=x=>projectJournalPriorFile(x,fs.readFileSync(new URL('../'+x,import.meta.url)));
const parse=x=>Papa.parse(x.toString('utf8'),{header:true,skipEmptyLines:true}).data;
const f=readH8Audit(),h=f.tables.hostplants,raw=read('normalized_data/hostplants.csv'),rows=parse(raw);
test('H8 exact eight source postimages and predecessor, no other raw change',()=>{
 assert.equal(sha(raw),h.after_sha256);
 assert.deepEqual(raw,read('public/hostplants.csv'));
 const prior=projectH8PriorRaw(raw,'hostplants',{strict:true});
 assert.equal(sha(prior),h.before_sha256);
 assert.deepEqual(projectH8PriorRows(rows,'hostplants',{strict:true}),parse(prior));
 const before=parse(prior),changed=rows.filter((r,i)=>JSON.stringify(r)!==JSON.stringify(before[i]));
 assert.deepEqual(changed.map(r=>r.record_id).sort(),h.rows.map(r=>r.id).sort());
 for(const r of h.rows){
  assert.deepEqual(rows[r.after_index-1],r.after,r.id);
  assert.equal(getPlantRecordRole(normalizeHostRecord(r.before)),r.before_role);
  assert.equal(getPlantRecordRole(normalizeHostRecord(r.after)),r.after_role);
 }
 for(const [table,digest] of Object.entries(f.unchanged))assert.equal(sha(projectN8PriorRaw(projectI4PriorRaw(read('normalized_data/'+table+'.csv'),table,{strict:true}),table,{strict:true})),digest,table);
 assert.throws(()=>projectH8PriorRaw(Buffer.concat([raw,Buffer.from('\n')]),'hostplants',{strict:true}));
 assert.throws(()=>projectH8PriorRows(rows.map((r,i)=>i? r:{...r,notes:'tampered'}),'hostplants',{strict:true}));
 assert.throws(()=>projectH8PriorRows(rows.slice(1),'hostplants',{strict:true}));
 assert.throws(()=>projectH8PriorRows([rows[1],rows[0],...rows.slice(2)],'hostplants',{strict:true}));
});
test('H8 collection4 are visible nonfeeding records and do not become food relations or quiz answers',()=>{
 const insects=Object.values(convertNormalizedDataToStandardFormat(parse(read('normalized_data/insects.csv')),rows,parse(read('normalized_data/general_notes.csv')))).flat();
 const owner=insects.find(x=>x.id==='species-0335');
 assert.ok(owner);
 const ylist=JSON.parse(read('normalized_data/ylist-lite.json'));
 const ds=buildHostPlantDataset(insects,ylist,parse(read('normalized_data/plant_profiles.csv')));
 const flowers=buildFlowerVisitPlantDataset(insects,ds.resolvedYList);
 const allRelated=mergePlantEntries({hostPlants:ds.hostPlantsMap,flowerVisitPlants:flowers,deadLeafPlants:ds.deadLeafPlants,plantDetails:ds.plantDetails});
 const routes=collectPlantPageNames(ds.hostPlantsMap,ds.plantDetails,Object.keys(flowers));
 const quiz=getQuizHostPlantRecords(owner).map(r=>r.name);
 const hostNames=getDetailHostNames(owner);
 const schema=buildInsectStructuredData(owner);
 const interactions=(schema.hasEcologicalInteraction??[]).map(r=>r.participantOrganism?.name);
 const collection=h.rows.filter(r=>r.after_role==='collection');
 assert.deepEqual(collection.map(r=>r.id).sort(),['hostplant-000311','hostplant-000312','hostplant-000313','hostplant-000314']);
 for(const r of collection){
  const name=r.after.plant_name,canonical=ds.aliasToCanonical[name]??name,rec=owner.hostPlantsDetailed.find(x=>x.recordId===r.id);
  assert.ok(rec,r.id);
  assert.equal(rec.name,name);
  assert.equal(rec.observationType,'採集植物');
  assert.equal(getPlantRecordRole(rec),'collection');
  assert.equal(getFoodWebPlantRole(rec,name),null);
  for(const a of [quiz,hostNames,interactions])assert.equal(a.includes(name)||a.includes(canonical),false,name);
  assert.equal((ds.hostPlantsMap[canonical]??[]).includes(owner.name),false,name);
  assert.equal((flowers[canonical]??[]).includes(owner.name),false,name);
  assert.equal((buildFlowerVisitMap([owner])[name]??[]).includes(owner.name),false,name);
  assert.ok(ds.plantDetails[canonical]?.collectionInsects?.includes(owner.name),name);
  assert.ok(allRelated[canonical]?.includes(owner.name),name);
  assert.ok(routes.includes(canonical),name);
  assert.ok(collectionMetaRecordsForPlant(owner,canonical,ds.plantDetails[canonical]).some(x=>x.recordId===r.id),r.id);
  for(const locale of ['ja','en']){
   const link=getCollectionPlantList(owner.hostPlantsDetailed,ds.plantDetails,locale).find(x=>x.name===name);
   assert.ok(link?.href,r.id);
   assert.equal(link.canonical,canonical,r.id);
   const reverse=getCollectionInsectList(ds.plantDetails[canonical],insects,locale).find(x=>x.name===owner.name);
   assert.ok(reverse?.href,r.id);
  }
 }
 // Captive feeding evidence is independent and must remain an actual host relation.
 assert.ok(owner.hostPlantsDetailed.some(r=>r.observationType==='飼育'&&getPlantRecordRole(r)==='host'));
});
