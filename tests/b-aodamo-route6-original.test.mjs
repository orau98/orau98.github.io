import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {buildHostPlantDataset,buildFlowerVisitPlantDataset} from '../scripts/lib/dataLiteBuilders.mjs';
import {buildPlantCanonicalMaps,mergePlantEntries} from '../src/utils/plantListMerge.js';
import {reviewedAodamoJaStaticNames,retainedPlantCleanRoutes} from '../scripts/lib/retainedPlantMetaRoutes.mjs';
import {getRetainedPlantMetaSlug} from '../scripts/lib/plantMetaSlugHistory.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const csv=p=>Papa.parse(read('normalized_data/'+p),{header:true,skipEmptyLines:true}).data;
const bytes=read('data/source_audits/b-aodamo-route6-original-2026-12-25.json'),f=JSON.parse(bytes),source=JSON.parse(read('normalized_data/ylist-lite.json')),labels=Object.keys(f.ylist_before);
const [ao,koba,ke,ara,maru,hoso]=labels;
const hosts=csv('hostplants.csv'),profiles=csv('plant_profiles.csv');
const inputs=f.raw.map(r=>({name:r.insect_id,hostPlantsDetailed:[{name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,notes:r.notes}]}));
const ids=(...names)=>[...new Set(f.raw.filter(r=>names.includes(r.plant_name)).map(r=>r.insect_id))].sort();
test('six source rows, 12 synonym records and independent three plus one remain byte-guarded, no raw edits',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'d120ddef34890d16af5fc15820ba30f90e6ab13a75ddb97864ade7b1799dbe7f');
 assert.deepEqual(hosts.filter(r=>labels.includes(r.plant_name)),f.raw);
 assert.deepEqual(profiles.filter(r=>labels.includes(r.plant_name)),f.profiles);
 assert.deepEqual(Object.fromEntries(labels.map(n=>[n,source.plants[n]||null])),f.ylist_before);
 assert.deepEqual(Object.fromEntries(labels.map(n=>[n,source.aliasToCanonical[n]||null])),f.alias_before);
 const original=structuredClone(source),{plantDetails,aliasToCanonical,hostPlantsMap,resolvedYList}=buildHostPlantDataset(inputs,source,profiles);
 assert.deepEqual(source,original);assert.equal(plantDetails[ao].scientificName,'Fraxinus lanuginosa f. serrata');assert.equal(plantDetails[ke].scientificName,'Fraxinus lanuginosa f. lanuginosa');assert.equal(plantDetails[maru].scientificName,'Fraxinus sieboldiana');
 assert.equal(plantDetails[ao].profile,null);assert.ok(plantDetails[ke].profile&&plantDetails[maru].profile);
 assert.equal(resolvedYList.aliasToCanonical[ao],undefined);assert.equal(aliasToCanonical[ao],ao);assert.equal(aliasToCanonical[koba],ao);assert.equal(aliasToCanonical[ara],ke);assert.equal(aliasToCanonical[hoso],maru);
 assert.deepEqual(plantDetails[ke].ambiguousAliases,[ao]);assert.ok(!plantDetails[ke].aliases.includes(ao));assert.ok(!plantDetails[ao].aliases.includes(ara));
 assert.deepEqual([...hostPlantsMap[ao]].sort(),ids(ao,koba));assert.equal(hostPlantsMap[ao].length,17);
 assert.deepEqual([...hostPlantsMap[maru]].sort(),ids(maru,hoso));assert.equal(hostPlantsMap[maru].length,4);assert.ok(!hostPlantsMap[ke]);
 assert.deepEqual(buildFlowerVisitPlantDataset(inputs,resolvedYList),{});
 const maps=buildPlantCanonicalMaps(plantDetails);assert.equal(maps.aliasToCanonical.get(koba),ao);assert.equal(maps.aliasToCanonical.get(ao),ao);assert.equal(maps.aliasToCanonical.get(ke),ke);assert.equal(maps.aliasToCanonical.get(ara),ke);assert.equal(maps.aliasToCanonical.get(hoso),maru);
 const merged=mergePlantEntries({hostPlants:hostPlantsMap,plantDetails});assert.deepEqual(merged[ke],[]);assert.deepEqual([...merged[ao]].sort(),ids(ao,koba));assert.deepEqual([...merged[maru]].sort(),ids(maru,hoso));
 assert.deepEqual(reviewedAodamoJaStaticNames(plantDetails,ao),[ao,koba]);assert.deepEqual(reviewedAodamoJaStaticNames(plantDetails,koba),[ao,koba]);assert.deepEqual(reviewedAodamoJaStaticNames(plantDetails,ke),[]);assert.deepEqual(reviewedAodamoJaStaticNames(plantDetails,maru),[]);
 assert.ok(retainedPlantCleanRoutes(plantDetails,'en').some(([a,t])=>a===koba&&decodeURIComponent(t)==='/en/plant/'+ao+'/'));
 assert.equal(getRetainedPlantMetaSlug(ao),'fraxinus-sieboldiana');assert.equal(getRetainedPlantMetaSlug(ke),'fraxinus-sieboldiana-2');assert.equal(getRetainedPlantMetaSlug(maru),'fraxinus-sieboldiana-3');
});
test('source rank, profile page, family and alias conflicts fail closed',()=>{
 for(const n of [ao,ke,maru])for(const k of ['scientificName','familyJp','familyEn','orderJp','orderEn']){
  const x=structuredClone(source);x.plants[n][k]+='tamper';assert.equal(buildHostPlantDataset(inputs,x,profiles).resolvedYList.aliasToCanonical[ao],ke,n+k);
 }
 for(const n of [ke,maru])for(const k of ['scientific_name','family','source','page','printed_page']){
  const x=profiles.map(r=>r.plant_name===n?{...r,[k]:r[k]+'tamper'}:r);assert.equal(buildHostPlantDataset(inputs,source,x).resolvedYList.aliasToCanonical[ao],ke,n+k);
 }
 for(const n of [koba,ara,hoso]){
  const x=structuredClone(source);x.aliasToCanonical[n]='other';assert.equal(buildHostPlantDataset(inputs,x,profiles).resolvedYList.aliasToCanonical[ao],ke,n);
 }
});
