import {projectSeventhHistoricRead} from './helpers/seventh-six-source-successor.mjs';
import {projectSixthPriorRaw} from './helpers/sixth-archive-primary-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {getSourceLink,getReferenceMeta,getCompactReferenceMeta,getReferenceMetaList} from '../src/utils/sourceLinks.js';
import {getHostPlantNoteCleanup} from '../src/utils/publicHostPlantNotes.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {buildHostPlantDataset,collectPlantPageNames} from '../scripts/lib/dataLiteBuilders.mjs';
import {fifthHosts as f,projectFifthPriorRaw,projectFifthPriorHostRows,projectFifthPriorBib} from './helpers/fifth-hosts-primary-successor.mjs';
const read=p=>{const raw=projectSeventhHistoricRead(p,fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));
 if(['normalized_data/hostplants.csv','public/hostplants.csv'].includes(p))return projectSixthPriorRaw(raw);return raw;};
const sha=x=>createHash('sha256').update(x).digest('hex');
const records=x=>toObjects(parseCsv(x)).map(({__recordIndex,...r})=>r);
const pairs=new Set(f.records.map(r=>r.insect_id+'\0'+r.plant_name));
test('17 exact primary hosts: raw append and protected data, 16 new sources, fail closed',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));assert.equal(sha(raw),f.after_sha256);
 const old=projectFifthPriorRaw(raw,{strict:true}),before=records(old),now=records(raw);assert.equal(sha(old),f.before_sha256);assert.equal(before.length,22137);assert.equal(now.length,22154);assert.equal(pairs.size,17);
 assert(!before.some(r=>pairs.has(r.insect_id+'\0'+r.plant_name)));assert.deepEqual(now,[...before,...f.records]);assert.deepEqual(projectFifthPriorHostRows(now),before);
 const parsed=parseCsv(raw);for(const c of f.records){const r=toObjects(parsed).find(x=>x.record_id===c.record_id);for(const [k,v] of Object.entries(c))assert.throws(()=>projectFifthPriorRaw(applyEdits(raw,parsed.records,[{recordIndex:r.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'-tamper'}]),{strict:true}),c.record_id+' '+k);}
 assert.throws(()=>projectFifthPriorRaw(old,{strict:true}));assert.throws(()=>projectFifthPriorRaw(raw+'\n'));
 for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(read(p)),h,p);
 const bib=read('src/utils/bibliographySupplement.js');assert.equal(sha(bib),f.bibliography.after_sha256);assert.equal(sha(projectFifthPriorBib(bib,{strict:true})),f.bibliography.before_sha256);assert.equal(f.bibliography.entries.length,16);
 for(const e of f.bibliography.entries)assert.throws(()=>projectFifthPriorBib(bib.replace(e.key,e.key+'-tamper'),{strict:true}));
});
test('all 17 exact roles and original page links; plant species and forms are source limited',()=>{
 const p=records(read('normalized_data/plant_profiles.csv')),y=JSON.parse(read('normalized_data/ylist-lite.json'));
 for(const r of f.records){const plant=p.find(x=>x.plant_name===r.plant_name);assert.equal(y.plants[r.plant_name].familyJp,r.plant_family);if(plant){assert.equal(plant.family,r.plant_family);assert.equal(plant.scientific_name,y.plants[r.plant_name].scientificName);}else assert(['ナシ','ダイズ','エンドウ'].includes(r.plant_name));
  assert.equal(getHostPlantNoteCleanup(r.notes).note,r.notes);
  const refs=r.reference.split('; ');const links=refs.map(ref=>{const key=ref.split(' ')[0],loc=ref.slice(key.length+1);const ent=f.bibliography.entries.find(x=>x.key===key);assert(ent,ref);const link=ent.pageLinks[loc];assert(link,ref);assert.equal(getSourceLink(ref),link);assert.equal(getReferenceMeta(ref).link,link);assert.equal(getCompactReferenceMeta(ref).link,link);return link;});
  for(const compact of [false,true])assert.deepEqual(getReferenceMetaList(r.reference,{compact}).map(x=>x.link),links);
  assert.equal(getPlantRecordRole({name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,reference:r.reference,notes:r.notes}),'host',r.record_id);
 }
 assert.equal(f.records.filter(r=>r.life_stage==='幼虫').length,17);
 assert.equal(f.records.filter(r=>r.observation_type==='野外（国内）').length,13);
 assert.equal(f.records.filter(r=>r.insect_id==='species-2923'&&r.plant_part==='茎').length,3);
 assert.equal(f.records.find(r=>r.insect_id==='species-3508').observation_type,'飼育');
 assert.equal(f.records.find(r=>r.insect_id==='species-2781').observation_type,'野外（国外）');
 assert.equal(f.records.find(r=>r.insect_id==='species-3406').observation_type,'野外（国外）');
});
test('exact 17 reverse links to 15 plants, no unrelated plant route additions or removals',()=>{
 const raw=read('normalized_data/hostplants.csv'),H=records(raw),old=records(projectFifthPriorRaw(raw));const y=JSON.parse(read('normalized_data/ylist-lite.json')),p=records(read('normalized_data/plant_profiles.csv'));
 const norm=r=>({name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,reference:r.reference,notes:r.notes});
 const ds=rows=>buildHostPlantDataset([...rows.reduce((m,r)=>{let x=m.get(r.insect_id);if(!x)m.set(r.insect_id,x={id:r.insect_id,name:r.insect_id,hostPlantsDetailed:[]});x.hostPlantsDetailed.push(norm(r));return m},new Map()).values()],y,p);
 const a=ds(old),b=ds(H);const expected=new Map();for(const r of f.records){const arr=expected.get(r.plant_name)||[];arr.push(r.insect_id);expected.set(r.plant_name,arr);}
 const changed=new Set([...Object.keys(a.hostPlantsMap),...Object.keys(b.hostPlantsMap)].filter(k=>JSON.stringify(a.hostPlantsMap[k])!==JSON.stringify(b.hostPlantsMap[k])));assert.deepEqual(changed,new Set(expected.keys()));for(const [name,ids] of expected){const prior=a.hostPlantsMap[name]||[],after=b.hostPlantsMap[name];for(const id of ids)assert(!prior.includes(id),name);assert.deepEqual(new Set(after),new Set([...prior,...ids]));assert.equal(after.length,prior.length+ids.length);}
 const before=new Set(collectPlantPageNames(a.hostPlantsMap,a.plantDetails)),after=new Set(collectPlantPageNames(b.hostPlantsMap,b.plantDetails));const newRoutes=[...after].filter(x=>!before.has(x));assert(newRoutes.every(x=>expected.has(x)));assert.deepEqual([...before].filter(x=>!after.has(x)),[]);
});
