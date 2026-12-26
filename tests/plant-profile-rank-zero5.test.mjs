import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {restorePriorOriginalValues,applyOriginalSuccessors} from '../scripts/lib/plantOriginalSuccessors20261223.mjs';
import {buildHostPlantDataset} from '../scripts/lib/dataLiteBuilders.mjs';
import {projectRankZero5ToPriorCsv, projectSpecimenToPriorCsv} from './helpers/plantNonblank97History.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
const bytes=read('data/source_audits/plant-profile-rank-zero5-2026-12-25.json'),f=JSON.parse(bytes),raw=read('normalized_data/plant_profiles.csv');
const rows=s=>toObjects(parseCsv(s)).map(({__recordIndex,...r})=>r);
const current=rows(projectSpecimenToPriorCsv(raw)),prior=rows(projectRankZero5ToPriorCsv(raw));const changes=new Map(f.changes.map(c=>[c.id,c]));
test('five source-literal infraspecific plant ranks correct the scientific field only, all prior data exact',()=>{
 assert.equal(sha(bytes),'035d89e13f8436b43be18f107202a4a48d9b314c49978a3c681161ca55dbf4e1');
 assert.deepEqual(f.counts,{modified:5});assert.equal(current.length,4884);assert.equal(prior.length,4884);
 assert.equal(changes.size,5);assert.equal(sha(projectSpecimenToPriorCsv(raw)),f.after_plant_sha256);assert.equal(sha(projectRankZero5ToPriorCsv(raw)),f.preceding_plant_sha256);
 assert.deepEqual(current,prior.map(r=>changes.get(r.profile_id)?.after||r));
 for(const c of f.changes){
  assert.deepEqual(current.find(r=>r.profile_id===c.id),c.after);
  assert.deepEqual(prior.find(r=>r.profile_id===c.id),c.before);
  assert.equal(Object.keys(c.before).length,18);
  assert.deepEqual(c.after,{...c.before,scientific_name:c.after.scientific_name});
  assert.notEqual(c.before.scientific_name,c.after.scientific_name);
  assert.match(c.evidence.image_sha256,/^[a-f0-9]{64}$/);
 }
 const older=restorePriorOriginalValues(current);applyOriginalSuccessors(older);assert.deepEqual(older,rows(raw));
});
test('exact historical reverse projection fails on every raw drift and each rank row rollback',()=>{
 const old=projectRankZero5ToPriorCsv(raw);assert.throws(()=>projectRankZero5ToPriorCsv(old));
 for(const c of f.changes){
  for(const [k,v] of Object.entries(c.after).filter(([k])=>k!=='profile_id'))assert.throws(()=>restorePriorOriginalValues([{...c.after,[k]:v+'tamper'}]));
 }
});
test('all five independent profile routes remain own unambiguous botanical taxon and no host is added or inherited',()=>{
 const hostRows=rows(read('normalized_data/hostplants.csv')),yr=JSON.parse(read('normalized_data/ylist-lite.json'));
 const beforeData=buildHostPlantDataset([],yr,prior),afterData=buildHostPlantDataset([],yr,current);
 assert.deepEqual(beforeData.aliasToCanonical,afterData.aliasToCanonical);
 assert.deepEqual(beforeData.hostPlantsMap,afterData.hostPlantsMap);
 for(const c of f.changes){const name=c.before.plant_name;assert.ok(!hostRows.some(r=>r.plant_name===name));assert.equal(afterData.aliasToCanonical[name],name);
 const b=beforeData.plantDetails[name],a=afterData.plantDetails[name];
 assert.equal(b.scientificName,c.before.scientific_name);assert.equal(a.scientificName,c.after.scientific_name);
 assert.deepEqual(a.aliases,b.aliases);assert.deepEqual(a.aliases,[name]);
 assert.equal(a.familyName,b.familyName);assert.equal(a.profile.source,b.profile.source);assert.equal(a.profile.printedPage,b.profile.printedPage);
 }
});
