import {projectARisoba4977ProtectedCsv} from './helpers/a-risoba4977-successor.mjs';
import {projectBJHJPriorHost} from './helpers/b-jhj-original3-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {watabikiHiranoFixture as f,projectWatabikiHiranoPriorHost,projectWatabikiHiranoPriorBib} from './helpers/watabiki-hirano-original2-successor.mjs';
import {buildHostPlantDataset} from '../scripts/lib/dataLiteBuilders.mjs';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getSourceLink} from '../src/utils/sourceLinks.js';
import {additionalBibliography} from '../src/utils/bibliographySupplement.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z),sha=x=>createHash('sha256').update(x).digest('hex');const normalized=r=>({name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,reference:r.reference,notes:r.notes});
test('exact two primary-source confirmed larval food records appended only; full existing raw, old source roles and alias rows preserved',()=>{
 const current=read('normalized_data/hostplants.csv');assert.equal(current,read('public/hostplants.csv'));const raw=projectBJHJPriorHost(current);const prior=rows(projectWatabikiHiranoPriorHost(raw)),live=rows(raw),added=f.host.additions.map(z=>z.after);assert.deepEqual(live,[...prior,...added]);assert.equal(prior.length,21900);assert.equal(live.length,21902);
 assert.equal(added.length,2);assert.ok(prior.every(r=>!f.insects.some(i=>i.insect_id===r.insect_id)));assert.ok(added.every(r=>r.life_stage==='幼虫'&&getPlantRecordRole(normalized(r))==='host'));
 assert.equal(added.find(r=>r.insect_id==='species-5185').plant_part,'');assert.equal(added.find(r=>r.insect_id==='species-1173').plant_part,'枯れた茎内部');assert.match(added.find(r=>r.insect_id==='species-1173').notes,/生葉の摂食を示す記録ではない/);
 const names=new Set(Object.values(f.existing_route_groups).flatMap(z=>z.aliases));assert.deepEqual(prior.filter(x=>names.has(x.plant_name)),f.existing_alias_rows);
 for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(projectARisoba4977ProtectedCsv(p,read(p))),h,p);
 assert.deepEqual(rows(read('normalized_data/insects.csv')).filter(r=>f.insects.some(x=>x.insect_id===r.insect_id)),f.insects);
 assert.deepEqual(rows(read('normalized_data/plant_profiles.csv')).filter(r=>f.profiles.some(x=>x.profile_id===r.profile_id)),f.profiles);
 for(const z of f.host.additions){assert.throws(()=>projectWatabikiHiranoPriorHost(raw.replace(z.afterRaw,'')));const parsed=parseCsv(raw),r=toObjects(parsed).find(x=>x.record_id===z.after.record_id);for(const [k,v] of Object.entries(z.after))assert.throws(()=>projectWatabikiHiranoPriorHost(applyEdits(raw,parsed.records,[{recordIndex:r.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));}
});
test('exact two separate plant species and original bibliography pages, no related host transfer',()=>{
 const a=f.host.additions.map(z=>z.after),y=JSON.parse(read('normalized_data/ylist-lite.json')),p=rows(read('normalized_data/plant_profiles.csv'));
 const data=buildHostPlantDataset(a.map(r=>({name:r.insect_id,hostPlantsDetailed:[normalized(r)]})),y,p);
 assert.deepEqual(data.hostPlantsMap,{'シマイスノキ':['species-5185'],'ヨシ':['species-1173']});
 for(const [n,sc] of [['シマイスノキ','Distylium lepidotum'],['ヨシ','Phragmites australis']]){assert.equal(data.plantDetails[n].scientificName,sc);assert.equal(data.aliasToCanonical[n],n);}
 assert.equal(sha(projectWatabikiHiranoPriorBib(read('src/utils/bibliographySupplement.js'))),f.bib.before_sha256);
 for(const e of f.bib.entries)assert.deepEqual(additionalBibliography.filter(x=>x.key===e.key),[e]);
 for(const r of a)assert.equal(getSourceLink(r.reference),f.sources.find(x=>x.id===r.insect_id).url);
});
