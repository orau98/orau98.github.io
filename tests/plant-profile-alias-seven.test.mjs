import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {buildHostPlantDataset,buildFlowerVisitPlantDataset} from '../scripts/lib/dataLiteBuilders.mjs';
import {buildPlantCanonicalMaps,mergePlantEntries} from '../src/utils/plantListMerge.js';
import {getSearchMatchTier} from '../src/utils/searchRelevance.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const csv=p=>Papa.parse(read('normalized_data/'+p),{header:true,skipEmptyLines:true}).data;
const bytes=read('data/source_audits/plant-profile-alias-seven-2026-12-24.json'),f=JSON.parse(bytes);
const rows=csv('plant_profiles.csv'),source=JSON.parse(read('normalized_data/ylist-lite.json'));
const insect=(n,name,family)=>({name:n,hostPlantsDetailed:[
 {name,family,lifeStage:'幼虫',plantPart:'葉'},
 {name,family,lifeStage:'成虫',plantPart:'花'}
]});
test('seven distinct original flora headings keep canonical identity while old homonyms remain ambiguous search terms',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'5fa004853cceae9a182546bfc2f2077a47f16d6442c270d41fbcd3f65f46e008');assert.equal(f.cases.length,7);
 const original=structuredClone(source);
 for(const c of f.cases){
  const [name,scientific,target,targetScientific,book,printed,page,family]=c.case;
  const own=rows.find(r=>r.profile_id===c.source_profile.profile_id);assert.deepEqual([own.plant_name,own.scientific_name,own.source,own.printed_page,own.page,own.family],[name,scientific,book,printed,page,family]);
  assert.match(c.original_source_image.sha256,/^[a-f0-9]{64}$/);
  const profiles=rows.filter(r=>[name,target].includes(r.plant_name));
  const records=[insect('ガ甲',name,family),insect('ガ乙',target,source.plants[target].familyJp)];
  for(const ordered of [profiles,profiles.toReversed()]){
   const {hostPlantsMap,plantDetails,aliasToCanonical,resolvedYList}=buildHostPlantDataset(records,source,ordered);
   assert.deepEqual(hostPlantsMap,{[name]:['ガ甲'],[target]:['ガ乙']});
   const flowerVisitPlants=buildFlowerVisitPlantDataset(records,resolvedYList);
   assert.deepEqual(flowerVisitPlants,{[name]:['ガ甲'],[target]:['ガ乙']});
   assert.deepEqual(mergePlantEntries({hostPlants:hostPlantsMap,flowerVisitPlants,plantDetails}),{[name]:['ガ甲'],[target]:['ガ乙']});
   assert.equal(plantDetails[name].scientificName,scientific);assert.equal(plantDetails[target].scientificName,targetScientific);
   assert.equal(aliasToCanonical[name],name);assert.equal(buildPlantCanonicalMaps(plantDetails).aliasToCanonical.get(name),name);
   assert.ok(!plantDetails[target].aliases.includes(name));assert.ok(plantDetails[target].ambiguousAliases.includes(name));
   assert.equal(getSearchMatchTier({names:plantDetails[target].ambiguousAliases},name),0);
   assert.equal(getSearchMatchTier({scientificNames:[plantDetails[name].scientificName]},scientific),0);
   assert.equal(resolvedYList.aliasToCanonical[name],undefined);
  }
  for(const field of ['scientific_name','family','source','printed_page','page']){
   const tampered=profiles.map(r=>r.plant_name===name?{...r,[field]:r[field]+'誤'}:r);
   assert.equal(buildHostPlantDataset([],source,tampered).resolvedYList.aliasToCanonical[name],target,field);
  }
  assert.equal(buildHostPlantDataset([],source,profiles.filter(r=>r.plant_name!==name)).resolvedYList.aliasToCanonical[name],target);
  const wrongTarget=structuredClone(source);wrongTarget.plants[target].scientificName+='誤';
  assert.equal(buildHostPlantDataset([],wrongTarget,profiles).resolvedYList.aliasToCanonical[name],target);
  const wrongRaw=structuredClone(source);wrongRaw.plants[name]={...(wrongRaw.plants[name]||{}),scientificName:'Wrong taxon'};
  assert.equal(buildHostPlantDataset([],wrongRaw,profiles).resolvedYList.aliasToCanonical[name],target);
 }
 assert.deepEqual(source,original);
});
test('the actual two ツルソバ insect records cannot leak into ソバカズラ; genuine host and other records remain',()=>{
 const h=csv('hostplants.csv'),p=rows;
 const exact=h.filter(r=>['hostplant-H3-0103','hostplant-ZUKAN4-P086155-0168','hostplant-900298'].includes(r.record_id));
 assert.deepEqual(exact.map(r=>[r.record_id,r.insect_id,r.plant_name,r.plant_family]),[
 ['hostplant-900298','species-H056','ソバカズラ','タデ科'],
 ['hostplant-H3-0103','species-1947','ツルソバ','タデ科'],
 ['hostplant-ZUKAN4-P086155-0168','species-0436','ツルソバ','タデ科']]);
 const insects=h.map(r=>({name:r.insect_id,hostPlantsDetailed:[{name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,notes:r.notes}]}));
 const {hostPlantsMap,plantDetails,resolvedYList}=buildHostPlantDataset(insects,source,p);
 assert.deepEqual(hostPlantsMap.ツルソバ,['species-0436','species-1947']);assert.deepEqual(hostPlantsMap.ソバカズラ,['species-H056']);
 assert.equal(plantDetails.ツルソバ.scientificName,'Persicaria chinensis');assert.equal(plantDetails.ソバカズラ.scientificName,'Fallopia convolvulus');
 assert.equal(plantDetails.モクタチバナ.scientificName,'Ardisia sieboldii');assert.ok(!plantDetails.モンタチバナ);
 assert.ok(resolvedYList.plants.モンタチバナ.ambiguousAliases.includes('モクタチバナ'));
 // Only these four IDs are newly linked to the real モクタチバナ.
 const added=['species-22011','species-22073','species-22604','species-22847'];
 const old=hostPlantsMap.モクタチバナ.filter(id=>!added.includes(id));
 assert.equal(old.length,33);
 assert.deepEqual(hostPlantsMap.モクタチバナ.filter(id=>added.includes(id)).sort(),added);
 assert.equal(hostPlantsMap.モクタチバナ.length,37);
});
