import {projectButterfly7HistoricRead} from './helpers/butterfly7-production-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {buildHostPlantDataset,buildFlowerVisitPlantDataset} from '../scripts/lib/dataLiteBuilders.mjs';
import {buildPlantCanonicalMaps,mergePlantEntries} from '../src/utils/plantListMerge.js';
import {hasReviewedAodamoIdentity,reviewedAodamoJaNames} from '../scripts/lib/aodamoReviewedRoutes.mjs';
import {collectionMetaPlantKeys,getStaticPlantRelation} from '../scripts/lib/collectionMeta.mjs';
import {getRetainedPlantMetaSlug} from '../scripts/lib/plantMetaSlugHistory.mjs';
const read=p=>projectButterfly7HistoricRead(p,fs.readFileSync(new URL('../'+p,import.meta.url),'utf8')),sha=x=>createHash('sha256').update(x).digest('hex');
const csv=p=>Papa.parse(read('normalized_data/'+p),{header:true,skipEmptyLines:true}).data;
const bytes=read('data/source_audits/aodamo-route6-production-2026-12-25.json'),f=JSON.parse(bytes),source=JSON.parse(read('normalized_data/ylist-lite.json')),labels=Object.keys(f.ylist_before);
const [ao,koba,ke,ara,maru,hoso]=labels;
const hosts=csv('hostplants.csv'),profiles=csv('plant_profiles.csv');
const byId=new Map();
for(const r of f.raw){if(!byId.has(r.insect_id))byId.set(r.insect_id,{id:r.insect_id,name:r.insect_id,hostPlantsDetailed:[]});byId.get(r.insect_id).hostPlantsDetailed.push({name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,notes:r.notes});}
const inputs=[...byId.values()],ids=(...names)=>[...new Set(f.raw.filter(r=>names.includes(r.plant_name)).map(r=>r.insect_id))].sort();
test('exact current 23 raw rows protected and source identity guarded, no host data change',()=>{
 assert.equal(sha(bytes),'fe46cc20ac376b5bbd96ac975ce37d6fc5b59b8d22b0ade5cd63d1b9c34efa64');for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(read(p)),h,p);
 assert.deepEqual(hosts.filter(r=>labels.includes(r.plant_name)),f.raw);assert.deepEqual(profiles.filter(r=>labels.includes(r.plant_name)),f.profiles);
 assert.deepEqual(Object.fromEntries(labels.map(n=>[n,source.plants[n]||null])),f.ylist_before);assert.deepEqual(Object.fromEntries(labels.map(n=>[n,source.aliasToCanonical[n]||null])),f.alias_before);
 const prior=structuredClone(source),ds=buildHostPlantDataset(inputs,source,profiles),d=ds.plantDetails;
 assert.deepEqual(source,prior);assert.equal(d[ao].scientificName,'Fraxinus lanuginosa f. serrata');assert.equal(d[ke].scientificName,'Fraxinus lanuginosa f. lanuginosa');assert.equal(d[maru].scientificName,'Fraxinus sieboldiana');
 assert.equal(d[ao].profile,null);assert.ok(d[ke].profile&&d[maru].profile);assert.equal(ds.resolvedYList.aliasToCanonical[ao],undefined);
 assert.equal(ds.aliasToCanonical[ao],ao);assert.equal(ds.aliasToCanonical[koba],ao);assert.equal(ds.aliasToCanonical[ara],ke);assert.equal(ds.aliasToCanonical[hoso],maru);
 assert.deepEqual(d[ke].ambiguousAliases,[ao]);assert.ok(!d[ke].aliases.includes(ao));assert.ok(!d[ao].aliases.includes(ara));
 assert.deepEqual([...ds.hostPlantsMap[ao]].sort(),ids(ao,koba));assert.equal(ds.hostPlantsMap[ao].length,18);assert.deepEqual([...ds.hostPlantsMap[maru]].sort(),ids(maru,hoso));assert.equal(ds.hostPlantsMap[maru].length,4);assert.ok(!ds.hostPlantsMap[ke]);
 assert.deepEqual(buildFlowerVisitPlantDataset(inputs,ds.resolvedYList),{});
 const maps=buildPlantCanonicalMaps(d);assert.equal(maps.aliasToCanonical.get(koba),ao);assert.equal(maps.aliasToCanonical.get(ke),ke);assert.equal(maps.aliasToCanonical.get(ara),ke);assert.equal(maps.aliasToCanonical.get(hoso),maru);
 const merged=mergePlantEntries({hostPlants:ds.hostPlantsMap,plantDetails:d});assert.deepEqual(merged[ke],[]);assert.deepEqual([...merged[ao]].sort(),ids(ao,koba));
});
test('static relation scopes and prior technical filenames preserve both aliases without nominal host transfer',()=>{
 const d=buildHostPlantDataset(inputs,source,profiles).plantDetails;assert.ok(hasReviewedAodamoIdentity(d));
 for(const n of [ao,koba]){const reviewed=reviewedAodamoJaNames(d,n);assert.deepEqual(reviewed,[ao,koba]);assert.deepEqual(new Set(collectionMetaPlantKeys(n,d[ao],v=>v,reviewed)),new Set([ao,koba]));assert.equal(inputs.filter(i=>getStaticPlantRelation(i,n,d[ao],v=>v,reviewed).usage.host).length,18);}
 for(const n of [ke,maru])assert.deepEqual(reviewedAodamoJaNames(d,n),[]);
 assert.equal(inputs.filter(i=>getStaticPlantRelation(i,ke,d[ke],v=>v).usage.host).length,0);
 assert.equal(getRetainedPlantMetaSlug(ao),'fraxinus-sieboldiana');assert.equal(getRetainedPlantMetaSlug(ke),'fraxinus-sieboldiana-2');assert.equal(getRetainedPlantMetaSlug(maru),'fraxinus-sieboldiana-3');
 for(const key of ['scientificName','familyName'])for(const n of [ao,ke,maru]){const bad=structuredClone(d);bad[n][key]+='tamper';assert.equal(hasReviewedAodamoIdentity(bad),false);}
});
test('source rank, profile page, family and alias conflicts fail closed',()=>{
 for(const n of [ao,ke,maru])for(const k of ['scientificName','familyJp','familyEn','orderJp','orderEn']){const x=structuredClone(source);x.plants[n][k]+='tamper';assert.equal(buildHostPlantDataset(inputs,x,profiles).resolvedYList.aliasToCanonical[ao],ke,n+k);}
 for(const n of [ke,maru])for(const k of ['scientific_name','family','source','page','printed_page']){const x=profiles.map(r=>r.plant_name===n?{...r,[k]:r[k]+'tamper'}:r);assert.equal(buildHostPlantDataset(inputs,source,x).resolvedYList.aliasToCanonical[ao],ke,n+k);}
 for(const n of [koba,ara,hoso]){const x=structuredClone(source);x.aliasToCanonical[n]='other';assert.equal(buildHostPlantDataset(inputs,x,profiles).resolvedYList.aliasToCanonical[ao],ke,n);}
});
