import {projectSeventhHistoricRead} from './helpers/seventh-six-source-successor.mjs';
import {projectNextTenPriorRaw,projectNextTenPriorBib} from './helpers/next-ten-hosts-primary-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {getSourceLink,getReferenceMeta,getCompactReferenceMeta} from '../src/utils/sourceLinks.js';
import {getHostPlantNoteCleanup} from '../src/utils/publicHostPlantNotes.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {buildHostPlantDataset,collectPlantPageNames} from '../scripts/lib/dataLiteBuilders.mjs';
import {tenHosts as f,projectTenPriorRaw,projectTenPriorHostRows,projectTenPriorBib} from './helpers/ten-hosts-primary-successor.mjs';
const read=p=>{const raw=projectSeventhHistoricRead(p,fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'));
 if(['normalized_data/hostplants.csv','public/hostplants.csv'].includes(p))return projectNextTenPriorRaw(raw);
 if(p==='src/utils/bibliographySupplement.js')return projectNextTenPriorBib(raw);
 return raw;
};
const sha=x=>createHash('sha256').update(x).digest('hex');
const records=x=>toObjects(parseCsv(x)).map(({__recordIndex,...r})=>r);
const pairs=new Set(f.records.map(r=>r.insect_id+'\0'+r.plant_name));
test('ten exact primary hosts: raw append and protected data, six exact sources, fail closed',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));assert.equal(sha(raw),f.after_sha256);
 const old=projectTenPriorRaw(raw,{strict:true}),before=records(old),now=records(raw);assert.equal(sha(old),f.before_sha256);assert.equal(before.length,22097);assert.equal(now.length,22107);assert.equal(pairs.size,10);
 assert(!before.some(r=>pairs.has(r.insect_id+'\0'+r.plant_name)));assert.deepEqual(now,[...before,...f.records]);assert.deepEqual(projectTenPriorHostRows(now),before);
 const parsed=parseCsv(raw);for(const c of f.records){const r=toObjects(parsed).find(x=>x.record_id===c.record_id);for(const [k,v] of Object.entries(c))assert.throws(()=>projectTenPriorRaw(applyEdits(raw,parsed.records,[{recordIndex:r.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'-tamper'}]),{strict:true}),c.record_id+' '+k);}
 assert.throws(()=>projectTenPriorRaw(old,{strict:true}));assert.throws(()=>projectTenPriorRaw(raw+'\n'));
 for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(read(p)),h,p);
 const bib=read('src/utils/bibliographySupplement.js');assert.equal(sha(bib),f.bibliography.after_sha256);assert.equal(sha(projectTenPriorBib(bib,{strict:true})),f.bibliography.before_sha256);assert.equal(f.bibliography.entries.length,6);
 for(const e of f.bibliography.entries)assert.throws(()=>projectTenPriorBib(bib.replace(e.key,e.key+'-tamper'),{strict:true}));
});
test('all ten exact roles and original page links; plant species and forms are source limited',()=>{
 const p=records(read('normalized_data/plant_profiles.csv')),y=JSON.parse(read('normalized_data/ylist-lite.json'));
 for(const r of f.records){const plant=p.find(x=>x.plant_name===r.plant_name);if(!plant)assert(['ダイズ','インゲンマメ'].includes(r.plant_name),r.plant_name);else assert.equal(plant.family,r.plant_family);assert.equal(y.plants[r.plant_name].familyJp,r.plant_family);
  assert.equal(getHostPlantNoteCleanup(r.notes).note,r.notes);const e=f.bibliography.entries.find(x=>r.reference.startsWith(x.key+' '));assert(e,r.reference);const link=e.pageLinks[r.reference.slice(e.key.length+1)];assert(link,r.reference);assert.equal(getSourceLink(r.reference),link,r.reference);assert.equal(getReferenceMeta(r.reference).link,link);assert.equal(getCompactReferenceMeta(r.reference).link,link);assert.equal(getPlantRecordRole({name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,reference:r.reference,notes:r.notes}),'host',r.record_id);}
 assert.equal(f.records.filter(r=>r.insect_id==='species-2410').length,3);assert.equal(f.records.find(r=>r.insect_id==='species-2538').observation_type,'飼育（国内）');
 assert.equal(f.records.find(r=>r.insect_id==='species-5411').plant_part,'');assert.equal(f.records.find(r=>r.insect_id==='species-22960').plant_part,'');assert.equal(f.records.filter(r=>r.life_stage==='成虫').length,4);
});
test('exact ten reverse links to nine plants, no unrelated plant route additions or removals',()=>{
 const raw=read('normalized_data/hostplants.csv'),H=records(raw),old=records(projectTenPriorRaw(raw));const y=JSON.parse(read('normalized_data/ylist-lite.json')),p=records(read('normalized_data/plant_profiles.csv'));
 const norm=r=>({name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,reference:r.reference,notes:r.notes});
 const ds=rows=>buildHostPlantDataset([...rows.reduce((m,r)=>{let x=m.get(r.insect_id);if(!x)m.set(r.insect_id,x={id:r.insect_id,name:r.insect_id,hostPlantsDetailed:[]});x.hostPlantsDetailed.push(norm(r));return m},new Map()).values()],y,p);
 const a=ds(old),b=ds(H);const expected=new Map();for(const r of f.records){const arr=expected.get(r.plant_name)||[];arr.push(r.insect_id);expected.set(r.plant_name,arr);}
 const changed=new Set([...Object.keys(a.hostPlantsMap),...Object.keys(b.hostPlantsMap)].filter(k=>JSON.stringify(a.hostPlantsMap[k])!==JSON.stringify(b.hostPlantsMap[k])));assert.deepEqual(changed,new Set(expected.keys()));for(const [name,ids] of expected){const prior=a.hostPlantsMap[name]||[],after=b.hostPlantsMap[name];for(const id of ids)assert(!prior.includes(id),name);assert.deepEqual(new Set(after),new Set([...prior,...ids]));assert.equal(after.length,prior.length+ids.length);}
 const before=new Set(collectPlantPageNames(a.hostPlantsMap,a.plantDetails)),after=new Set(collectPlantPageNames(b.hostPlantsMap,b.plantDetails));const newRoutes=[...after].filter(x=>!before.has(x));assert(newRoutes.every(x=>expected.has(x)));assert.deepEqual([...before].filter(x=>!after.has(x)),[]);
});
