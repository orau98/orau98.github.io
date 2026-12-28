import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {projectPlantNamePriorRows,readPlantNameAudit} from '../scripts/lib/plantNameHistory.mjs';
import {projectPendingRebasedFile} from '../scripts/lib/pendingEightHistory.mjs';
import {buildHostPlantDataset,buildFlowerVisitPlantDataset,collectPlantPageNames} from '../scripts/lib/dataLiteBuilders.mjs';
import {buildPlantCanonicalMaps,mergePlantEntries} from '../src/utils/plantListMerge.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const csv=p=>Papa.parse(read('normalized_data/'+p),{header:true,skipEmptyLines:true}).data;
const bytes=read('data/source_audits/b-jacobaea-route1-original-2026-12-25.json'),f=JSON.parse(bytes),source=JSON.parse(read('normalized_data/ylist-lite.json'));
const ja='シロタエギク',ce='シラタエヤグルマギク',labels=[ja,ce],hosts=csv('hostplants.csv'),profiles=csv('plant_profiles.csv');
const inputs=f.raw.map(r=>({name:r.insect_id,hostPlantsDetailed:[{name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,notes:r.notes}]}));
test('Std II literal route retains exactly the one original raw record and two distinct taxon identities',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'ef5d56727dcb55f927f81b6d76623b9ab7b6efa9b2d01f8732f893a149048996');
 const concernsLabel=r=>labels.includes(r.plant_name);
 // 最新の確定済みCSVを全行の封印付き履歴で復元し、旧原典台帳を別に検証する。
 const prior=projectPendingRebasedFile('normalized_data/hostplants.csv',read('normalized_data/hostplants.csv'),{strict:true,liveOnly:true});
 assert.equal(createHash('sha256').update(prior).digest('hex'),readPlantNameAudit().reviewed_sha256);
 const historicalRows=Papa.parse(prior,{header:true,skipEmptyLines:true}).data;
 assert.deepEqual(projectPlantNamePriorRows(historicalRows).filter(concernsLabel),f.raw);
 // 第2巻167頁の寄主欄はシロタエギクを明記。観察条件と食べた部位は記載なし。
 assert.deepEqual(hosts.filter(concernsLabel),f.raw.map(r=>({...r,observation_type:'文献',plant_part:''})));
 assert.deepEqual(profiles.filter(r=>labels.includes(r.plant_name)),[]);
 assert.deepEqual(Object.fromEntries(labels.map(n=>[n,source.plants[n]])),f.ylist_before);
 const original=structuredClone(source);
 const {plantDetails,aliasToCanonical,hostPlantsMap,resolvedYList}=buildHostPlantDataset(inputs,source,profiles);
 assert.deepEqual(source,original);
 assert.equal(plantDetails[ja].scientificName,'Jacobaea maritima');
 assert.equal(plantDetails[ce].scientificName,'Centaurea cineraria');
 assert.equal(plantDetails[ja].profile,null);assert.equal(plantDetails[ce].profile,null);
 assert.equal(resolvedYList.aliasToCanonical[ja],undefined);
 assert.equal(aliasToCanonical[ja],ja);
 assert.ok(!plantDetails[ce].aliases.includes(ja));
 assert.deepEqual(plantDetails[ce].ambiguousAliases,[ja]);
 assert.deepEqual(hostPlantsMap,{[ja]:['species-4859']});
 assert.deepEqual(buildFlowerVisitPlantDataset(inputs,resolvedYList),{});
 const maps=buildPlantCanonicalMaps(plantDetails);
 assert.equal(maps.aliasToCanonical.get(ja),ja);assert.equal(maps.aliasToCanonical.get(ce),ce);
 const merged=mergePlantEntries({hostPlants:hostPlantsMap,plantDetails});
 assert.deepEqual(merged[ja],['species-4859']);assert.deepEqual(merged[ce],[]);
 assert.ok(collectPlantPageNames(hostPlantsMap,plantDetails).includes(ce));
});
test('alias correction fails closed on changed source identities, family, order and former source alias',()=>{
 for(const n of labels)for(const field of ['scientificName','familyJp','familyEn','orderJp','orderEn']){
  const x=structuredClone(source);x.plants[n][field]+='tamper';
  const r=buildHostPlantDataset(inputs,x,[]);
  assert.equal(r.resolvedYList.aliasToCanonical[ja],ce,n+field);
 }
 const x=structuredClone(source);x.plants[ce].aliases=[];
 assert.equal(buildHostPlantDataset(inputs,x,[]).resolvedYList.aliasToCanonical[ja],ce);
 const y=structuredClone(source);y.aliasToCanonical[ja]='別植物';
 assert.equal(buildHostPlantDataset(inputs,y,[]).resolvedYList.aliasToCanonical[ja],'別植物');
 assert.ok(!buildHostPlantDataset([],source,[]).plantDetails[ce]);
});
