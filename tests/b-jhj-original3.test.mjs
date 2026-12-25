import {projectARisoba4977ProtectedCsv} from './helpers/a-risoba4977-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {bjhjFixture as f,projectBJHJPriorHost,projectBJHJPriorBib} from './helpers/b-jhj-original3-successor.mjs';
import {buildHostPlantDataset} from '../scripts/lib/dataLiteBuilders.mjs';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getSourceLink} from '../src/utils/sourceLinks.js';
import {additionalBibliography} from '../src/utils/bibliographySupplement.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z),sha=x=>createHash('sha256').update(x).digest('hex');const normalized=r=>({name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,reference:r.reference,notes:r.notes});
test('three exact positive source records appended, all other raw unchanged, held #3087 conflicting plant route excluded',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));const prior=rows(projectBJHJPriorHost(raw)),live=rows(raw),added=f.host.additions.map(z=>z.after);assert.deepEqual(live,[...prior,...added]);assert.equal(prior.length,21902);assert.equal(live.length,21905);
 assert.equal(added.length,3);assert.ok(prior.every(r=>!f.insects.some(i=>i.insect_id===r.insect_id)));assert.ok(added.every(r=>r.life_stage==='幼虫'&&getPlantRecordRole(normalized(r))==='host'));assert.ok(!live.some(r=>r.insect_id==='species-3087'));
 const a=added.find(r=>r.insect_id==='species-1853');assert.equal(a.observation_type,'飼育');assert.equal(a.plant_part,'');assert.match(a.notes,/採集部位/);assert.match(a.notes,/Asarum takanoi/);
 const b=added.find(r=>r.insect_id==='species-2827');assert.equal(b.observation_type,'野外（国内）');assert.equal(b.plant_part,'葉');assert.match(b.notes,/169–170/);
 const c=added.find(r=>r.insect_id==='species-4947');assert.equal(c.observation_type,'飼育');assert.equal(c.plant_part,'葉');assert.match(c.notes,/枝は野外採集部位/);
 const names=new Set(Object.values(f.existing_route_groups).flatMap(z=>z.aliases));assert.deepEqual(prior.filter(x=>names.has(x.plant_name)),f.existing_alias_rows);
 for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(projectARisoba4977ProtectedCsv(p,read(p))),h,p);
 assert.deepEqual(rows(read('normalized_data/insects.csv')).filter(r=>f.insects.some(x=>x.insect_id===r.insect_id)),f.insects);
 assert.deepEqual(rows(read('normalized_data/plant_profiles.csv')).filter(r=>f.profiles.some(x=>x.profile_id===r.profile_id)),f.profiles);
 assert.deepEqual(rows(read('normalized_data/general_notes.csv')).filter(r=>f.insects.some(x=>x.insect_id===r.insect_id)),f.existing_target_notes);
 for(const z of f.host.additions){assert.throws(()=>projectBJHJPriorHost(raw.replace(z.afterRaw,'')));const parsed=parseCsv(raw),r=toObjects(parsed).find(x=>x.record_id===z.after.record_id);for(const [k,v] of Object.entries(z.after))assert.throws(()=>projectBJHJPriorHost(applyEdits(raw,parsed.records,[{recordIndex:r.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));}
});
test('three exact source plant identities, no forced modern Crateva route, bibliography pages',()=>{
 const a=f.host.additions.map(z=>z.after),y=JSON.parse(read('normalized_data/ylist-lite.json')),p=rows(read('normalized_data/plant_profiles.csv'));
 const data=buildHostPlantDataset(a.map(r=>({name:r.insect_id,hostPlantsDetailed:[normalized(r)]})),y,p);
 assert.deepEqual(data.hostPlantsMap,{'ヒメカンアオイ':['species-1853'],'モモ':['species-2827'],'ブナ':['species-4947']});
 for(const [n,sc] of [['ヒメカンアオイ','Asarum takaoi'],['モモ','Prunus persica'],['ブナ','Fagus crenata']]){assert.equal(data.plantDetails[n].scientificName,sc);assert.equal(data.aliasToCanonical[n],n);}
 assert.equal(sha(projectBJHJPriorBib(read('src/utils/bibliographySupplement.js'))),f.bib.before_sha256);
 for(const e of f.bib.entries)assert.deepEqual(additionalBibliography.filter(x=>x.key===e.key),[e]);
 for(const r of a)assert.equal(getSourceLink(r.reference),f.sources.find(x=>x.id===r.insect_id).url);
});
