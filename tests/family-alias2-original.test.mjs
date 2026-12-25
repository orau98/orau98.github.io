import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {createHash} from 'node:crypto';
import Papa from 'papaparse';
import {getStaticPlantRelation} from '../scripts/lib/collectionMeta.mjs';
import {buildHostPlantDataset} from '../scripts/lib/dataLiteBuilders.mjs';
import {reviewedFamilyAliasCleanRoutes,reviewedFamilyAliasJaStaticNames} from '../scripts/lib/retainedPlantMetaRoutes.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const csv=p=>Papa.parse(read('normalized_data/'+p),{header:true,skipEmptyLines:true}).data;
const bytes=read('data/source_audits/family-alias2-original-2026-12-25.json'),fixture=JSON.parse(bytes),source=JSON.parse(read('normalized_data/ylist-lite.json'));
const hosts=csv('hostplants.csv'),profiles=csv('plant_profiles.csv'),all=fixture.pairs.flatMap(x=>x.allRaw);
const grouped=new Map();
for(const r of all){
 const insect=grouped.get(r.insect_id)||{id:r.insect_id,name:r.insect_id,hostPlantsDetailed:[]};
 insect.hostPlantsDetailed.push({recordId:r.record_id,name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,reference:r.reference,notes:r.notes});
 grouped.set(r.insect_id,insect);
}
const {plantDetails,hostPlantsMap,aliasToCanonical}=buildHostPlantDataset([...grouped.values()], source,profiles);
test('two exact same species original flora profiles and 38 raw records remain unchanged, no duplicate observations',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'5e38a0ff0e237ff287e83120c741fcef7559a0477a6435256125f317866ee2aa');
 assert.equal(all.length,38);assert.equal(new Set(all.map(r=>r.record_id)).size,38);
 for(const f of fixture.pairs){
  assert.deepEqual(hosts.filter(r=>[f.literal,f.target].includes(r.plant_name)),f.allRaw);
  assert.deepEqual(profiles.find(p=>p.profile_id===f.profile.profile_id),f.profile);
  assert.equal(aliasToCanonical[f.literal],f.target);
  assert.equal(hostPlantsMap[f.target].length,f.roles.host);
  assert.match(f.source_image_sha256,/^[a-f0-9]{64}$/);
 }
});
test('exact JA static union preserves separate host and flower roles',()=>{
 for(const f of fixture.pairs)for(const name of [f.literal,f.target]){
  const names=reviewedFamilyAliasJaStaticNames(plantDetails,name);assert.deepEqual(names,[f.literal,f.target]);
  const insects=[...grouped.values()].filter(i=>i.hostPlantsDetailed.some(z=>names.includes(z.name)));
  assert.equal(insects.length,f.roles.host+f.roles.flower);
  const relations=insects.map(i=>getStaticPlantRelation(i,name,plantDetails[name]||{},x=>x,names));
  assert.equal(relations.filter(x=>x.usage.host).length,f.roles.host);
  assert.equal(relations.filter(x=>x.usage.flower).length,f.roles.flower);
  assert.ok(relations.every(x=>x.records.length===0));
 }
 assert.deepEqual(reviewedFamilyAliasJaStaticNames(plantDetails,'ネズ'),[]);
});
test('English two reviewed noindex legacy entrances fail closed on botanical identity, rank, source, alias or conflicting profile',()=>{
 const expected=fixture.pairs.map(f=>[f.literal,'/en/plant/'+encodeURIComponent(f.target)+'/']);
 assert.deepEqual(reviewedFamilyAliasCleanRoutes(plantDetails,'en'),expected);
 assert.deepEqual(reviewedFamilyAliasCleanRoutes(plantDetails,'ja'),[]);
 for(const f of fixture.pairs){
  for(const key of ['scientificName','familyName','source','printedPage','page','aliases','ambiguousAliases']){
   const p=structuredClone(plantDetails);
   if(['source','printedPage','page'].includes(key))p[f.target].profile[key]+='tamper';
   else if(key==='aliases')p[f.target][key]=[];
   else if(key==='ambiguousAliases')p[f.target][key]=[f.literal];
   else p[f.target][key]+='tamper';
   assert.deepEqual(reviewedFamilyAliasJaStaticNames(p,f.literal),[],key);assert.ok(!reviewedFamilyAliasCleanRoutes(p,'en').some(([x])=>x===f.literal),key);
  }
  for(const p of [{...plantDetails,[f.literal]:{scientificName:'Other species'}},{...plantDetails,other:{aliases:[f.literal]}}])assert.deepEqual(reviewedFamilyAliasJaStaticNames(p,f.literal),[]);
 }
});
