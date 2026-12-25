import {projectButterfly7HistoricRead} from './helpers/butterfly7-production-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {buildHostPlantDataset,buildFlowerVisitPlantDataset} from '../scripts/lib/dataLiteBuilders.mjs';
import {buildPlantCanonicalMaps,mergePlantEntries} from '../src/utils/plantListMerge.js';
const read=p=>projectButterfly7HistoricRead(p,fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));
const csv=p=>Papa.parse(read('normalized_data/'+p),{header:true,skipEmptyLines:true}).data;
const bytes=read('data/source_audits/hop-route13-production-2026-12-25.json'),f=JSON.parse(bytes),source=JSON.parse(read('normalized_data/ylist-lite.json')),labels=Object.keys(f.ylist_before),[crop,wild,alias]=labels;
const hosts=csv('hostplants.csv'),profiles=csv('plant_profiles.csv');
const inputs=f.raw.map(r=>({name:r.insect_id,hostPlantsDetailed:[{name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,notes:r.notes}]}));
const ids=n=>[...new Set(f.raw.filter(r=>r.plant_name===n).map(r=>r.insect_id))].sort();
test('13 exact original literal raw records, separate nominal cultivated hop and wild variety, source role and rank unchanged',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'41f3d9f7b53478e27fdf1ea3bfc0fb0859d4fda3d0a48e11ce78c5fa82ffb404');
 for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(createHash('sha256').update(read(p)).digest('hex'),h,p);
 assert.deepEqual(hosts.filter(r=>labels.includes(r.plant_name)),f.raw);assert.deepEqual(profiles.filter(r=>labels.includes(r.plant_name)),f.profiles);
 assert.deepEqual(Object.fromEntries(labels.map(n=>[n,source.plants[n]||null])),f.ylist_before);assert.deepEqual(Object.fromEntries(labels.map(n=>[n,source.aliasToCanonical[n]||null])),f.alias_before);
 const original=structuredClone(source),{plantDetails,aliasToCanonical,hostPlantsMap,resolvedYList}=buildHostPlantDataset(inputs,source,profiles);
 assert.deepEqual(source,original);assert.equal(plantDetails[crop].scientificName,'Humulus lupulus var. lupulus');assert.equal(plantDetails[wild].scientificName,'Humulus lupulus var. cordifolius');
 assert.equal(plantDetails[crop].profile,null);assert.ok(plantDetails[wild].profile);assert.ok(!plantDetails[alias]);
 assert.equal(resolvedYList.aliasToCanonical[crop],undefined);assert.equal(aliasToCanonical[crop],crop);assert.equal(aliasToCanonical[alias],crop);
 assert.ok(!plantDetails[wild].aliases.includes(crop));assert.ok(!plantDetails[wild].aliases.includes(alias));assert.ok(plantDetails[crop].aliases.includes(alias));
 assert.deepEqual([...hostPlantsMap[crop]].sort(),ids(crop));assert.equal(hostPlantsMap[crop].length,6);
 assert.deepEqual([...hostPlantsMap[wild]].sort(),ids(wild));assert.equal(hostPlantsMap[wild].length,7);
 assert.equal(ids(crop).filter(i=>ids(wild).includes(i)).length,4);assert.ok(!hostPlantsMap[alias]);
 assert.deepEqual(buildFlowerVisitPlantDataset(inputs,resolvedYList),{});
 const maps=buildPlantCanonicalMaps(plantDetails);assert.equal(maps.aliasToCanonical.get(alias),crop);assert.equal(maps.aliasToCanonical.get(crop),crop);assert.equal(maps.aliasToCanonical.get(wild),wild);
 const merged=mergePlantEntries({hostPlants:hostPlantsMap,plantDetails});assert.deepEqual([...merged[crop]].sort(),ids(crop));assert.deepEqual([...merged[wild]].sort(),ids(wild));
 assert.ok(f.raw.some(r=>r.record_id==='hostplant-901276'));assert.ok(f.raw.some(r=>r.record_id==='hostplant-PDFAUDIT-20260710-0137'));
});
test('changed botanical rank, family, original profile page and prior alias fail closed',()=>{
 for(const n of [crop,wild])for(const k of ['scientificName','familyJp','familyEn','orderJp','orderEn']){
  const x=structuredClone(source);x.plants[n][k]+='tamper';assert.equal(buildHostPlantDataset(inputs,x,profiles).resolvedYList.aliasToCanonical[crop],wild,n+k);
 }
 for(const k of ['scientific_name','family','source','page','printed_page']){
  const x=profiles.map(r=>r.plant_name===wild?{...r,[k]:r[k]+'tamper'}:r);assert.equal(buildHostPlantDataset(inputs,source,x).resolvedYList.aliasToCanonical[crop],wild,k);
 }
 const x=structuredClone(source);x.aliasToCanonical[alias]='other';assert.equal(buildHostPlantDataset(inputs,x,profiles).resolvedYList.aliasToCanonical[crop],wild);
 const y=structuredClone(source);y.plants[alias]={scientificName:'Humulus other'};assert.equal(buildHostPlantDataset(inputs,y,profiles).resolvedYList.aliasToCanonical[crop],wild);
});
