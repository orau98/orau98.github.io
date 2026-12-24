import assert from 'node:assert/strict';import fs from 'node:fs';import test from 'node:test';import {createHash} from 'node:crypto';import Papa from 'papaparse';
import {getStaticPlantRelation} from '../scripts/lib/collectionMeta.mjs';
import {buildHostPlantDataset} from '../scripts/lib/dataLiteBuilders.mjs';
import {buildPlantCanonicalMaps,mergePlantEntries} from '../src/utils/plantListMerge.js';
import {retainedPlantCleanRoutes,retainedPlantMetaRoutes,reviewedViciaJaStaticNames} from '../scripts/lib/retainedPlantMetaRoutes.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const csv=p=>Papa.parse(read('normalized_data/'+p),{header:true,skipEmptyLines:true}).data;
const bytes=read('data/source_audits/b-vicia-daucus-route2-original-2026-12-25.json'),f=JSON.parse(bytes),source=JSON.parse(read('normalized_data/ylist-lite.json'));
const profiles=csv('plant_profiles.csv'),hosts=csv('hostplants.csv'),labels=['カラスノエンドウ','ヤハズエンドウ','イブキノエンドウ','ノラニンジン','ニンジン'];
const selected=hosts.filter(r=>labels.includes(r.plant_name));
const inputs=selected.map(r=>({name:r.insect_id,hostPlantsDetailed:[{name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,notes:r.notes}]}));
const exact=(...names)=>[...new Set(selected.filter(r=>names.includes(r.plant_name)).map(r=>r.insect_id))].sort();
const setEqual=(a,b)=>assert.deepEqual([...a].sort(),[...b].sort());
const path=(n,l='ja')=>'/'+(l==='en'?'en/':'')+'plant/'+encodeURIComponent(n)+'/';
test('two independently verified route corrections retain all 22 source rows, two original profiles, and do not promote biological records',()=>{
 assert.equal(selected.length,22);assert.deepEqual(selected,f.hostplants);assert.deepEqual(f.plant_profiles.map(p=>profiles.find(z=>z.profile_id===p.profile_id)),f.plant_profiles);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'b70542fc822da5a33edb4cee4c6da12ae655ef7c95c6f7b8103b2d85c554d53a');
 const original=structuredClone(source);
 const {hostPlantsMap,plantDetails,aliasToCanonical,resolvedYList}=buildHostPlantDataset(inputs,source,profiles);
 assert.deepEqual(source,original);
 assert.equal(aliasToCanonical.カラスノエンドウ,'ヤハズエンドウ');
 assert.equal(resolvedYList.aliasToCanonical.カラスノエンドウ,'ヤハズエンドウ');
 assert.equal(resolvedYList.aliasToCanonical.ノラニンジン,undefined);
 assert.equal(aliasToCanonical.ノラニンジン,'ノラニンジン');
 setEqual(hostPlantsMap.ヤハズエンドウ,exact('カラスノエンドウ','ヤハズエンドウ'));assert.equal(hostPlantsMap.ヤハズエンドウ.length,11);
 assert.ok(!hostPlantsMap.イブキノエンドウ);assert.ok(!hostPlantsMap.カラスノエンドウ);
 setEqual(hostPlantsMap.ノラニンジン,exact('ノラニンジン'));assert.equal(hostPlantsMap.ノラニンジン.length,2);
 setEqual(hostPlantsMap.ニンジン,exact('ニンジン'));assert.equal(hostPlantsMap.ニンジン.length,8);
 assert.equal(plantDetails.ヤハズエンドウ.scientificName,'Vicia sativa subsp. nigra');assert.ok(plantDetails.ヤハズエンドウ.profile);
 assert.equal(plantDetails.イブキノエンドウ.scientificName,'Vicia sepium');assert.ok(plantDetails.イブキノエンドウ.profile);
 assert.ok(!plantDetails.イブキノエンドウ.aliases.includes('カラスノエンドウ'));
 assert.ok(plantDetails.イブキノエンドウ.ambiguousAliases.includes('カラスノエンドウ'));
 assert.ok(resolvedYList.plants.イブキノエンドウ.aliases.includes('コモンベッチ'));
 assert.equal(plantDetails.ノラニンジン.scientificName,'Daucus carota');assert.equal(plantDetails.ノラニンジン.profile,null);
 assert.equal(plantDetails.ニンジン.scientificName,'Daucus carota subsp. sativus');
 assert.ok(!plantDetails.ニンジン.aliases.includes('ノラニンジン'));
 const maps=buildPlantCanonicalMaps(plantDetails);assert.equal(maps.aliasToCanonical.get('カラスノエンドウ'),'ヤハズエンドウ');
 assert.equal(maps.aliasToCanonical.get('ノラニンジン'),'ノラニンジン');
 const merged=mergePlantEntries({hostPlants:hostPlantsMap,plantDetails});
 setEqual(merged.ヤハズエンドウ,exact('カラスノエンドウ','ヤハズエンドウ'));assert.deepEqual(merged.イブキノエンドウ,[]);
 assert.deepEqual(retainedPlantCleanRoutes(plantDetails,'en'),[['カラスノエンドウ',path('ヤハズエンドウ','en')]]);
 assert.ok(retainedPlantMetaRoutes(plantDetails,hostPlantsMap).some(([f,t])=>f==='en/meta/plant/vicia-sepium.html'&&t===path('イブキノエンドウ','en')));
});
test('two route corrections fail closed on changed source identity/rank/alias and do not consume unrelated Vicia aliases',()=>{
 for(const name of ['ヤハズエンドウ','イブキノエンドウ'])for(const field of ['scientific_name','family','source','printed_page','page']){
  const changed=profiles.map(p=>p.plant_name===name?{...p,[field]:p[field]+'tamper'}:p);
  assert.equal(buildHostPlantDataset([],source,changed).resolvedYList.aliasToCanonical.カラスノエンドウ,'イブキノエンドウ',name+':'+field);
 }
 for(const name of ['ヤハズエンドウ','イブキノエンドウ']){
  const x=structuredClone(source);x.plants[name].scientificName+='tamper';
  assert.equal(buildHostPlantDataset([],x,profiles).resolvedYList.aliasToCanonical.カラスノエンドウ,'イブキノエンドウ');
 }
 for(const field of ['scientificName','familyJp','familyEn','orderJp','orderEn']){
  const x=structuredClone(source);x.plants.ニンジン[field]+='tamper';
  assert.equal(buildHostPlantDataset([],x,profiles).resolvedYList.aliasToCanonical.ノラニンジン,'ニンジン',field);
 }
 const x=structuredClone(source);x.plants.ノラニンジン={scientificName:'Daucus other'};
 assert.equal(buildHostPlantDataset([],x,profiles).resolvedYList.aliasToCanonical.ノラニンジン,'ニンジン');
});

test('two modern JA vernacular static pages aggregate the exact same 11 insect IDs without rewriting or duplicating raw source labels',()=>{
 const {plantDetails}=buildHostPlantDataset(inputs,source,profiles);
 const grouped=new Map();
 for(const r of selected){
  const insect=grouped.get(r.insect_id)||{id:r.insect_id,name:r.insect_id,hostPlantsDetailed:[]};
  insect.hostPlantsDetailed.push({recordId:r.record_id,name:r.plant_name,family:r.plant_family,
    observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,reference:r.reference,notes:r.notes});
  grouped.set(r.insect_id,insect);
 }
 for(const name of ['カラスノエンドウ','ヤハズエンドウ']){
  const labels=reviewedViciaJaStaticNames(plantDetails,name);assert.deepEqual(labels,['カラスノエンドウ','ヤハズエンドウ']);
  const related=[...grouped.values()].filter(i=>i.hostPlantsDetailed.some(z=>labels.includes(z.name)));
  assert.equal(related.length,11);
  setEqual(related.map(i=>i.id),exact(...labels));
  for(const insect of related){
   const use=getStaticPlantRelation(insect,name,plantDetails[name]||{},value=>value,labels);
   assert.ok(use.usage.host,insect.id);assert.equal(use.usage.flower,false,insect.id);
   assert.equal(use.records.length,0,insect.id);
  }
  const records=related.flatMap(i=>i.hostPlantsDetailed.filter(z=>labels.includes(z.name)));
  assert.equal(records.length,12);assert.equal(new Set(records.map(z=>z.recordId)).size,12);
  assert.ok(records.every(z=>z.reference));assert.equal(records.filter(z=>z.name==='カラスノエンドウ').length,7);
  assert.equal(records.filter(z=>z.name==='ヤハズエンドウ').length,5);
 }
 for(const n of ['イブキノエンドウ','ニンジン','ノラニンジン','コモンベッチ'])assert.deepEqual(reviewedViciaJaStaticNames(plantDetails,n),[]);
 const drift=structuredClone(plantDetails);drift.ヤハズエンドウ.scientificName='Vicia sepium';assert.deepEqual(reviewedViciaJaStaticNames(drift,'カラスノエンドウ'),[]);
});
