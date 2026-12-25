import {projectSeventhHistoricRead} from './helpers/seventh-six-source-successor.mjs';
import {projectTenPriorRaw,projectTenPriorBib} from './helpers/ten-hosts-primary-successor.mjs';
import {projectElevenMothNomenclaturePriorCsv} from './helpers/eleven-moth-nomenclature-successor.mjs';
import {projectHistoricalInstagramRead} from './helpers/instagram-refresh-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {getSourceLink,getReferenceMeta,getCompactReferenceMeta} from '../src/utils/sourceLinks.js';
import {getHostPlantNoteCleanup} from '../src/utils/publicHostPlantNotes.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {buildHostPlantDataset,collectPlantPageNames} from '../scripts/lib/dataLiteBuilders.mjs';
import {eightHosts as f,projectEightPriorRaw,projectEightPriorHostRows,projectEightPriorBib} from './helpers/eight-hosts-primary-successor.mjs';
const read=p=>{
 const raw=projectHistoricalInstagramRead(p,projectSeventhHistoricRead(p,fs.readFileSync(new URL('../'+p,import.meta.url),'utf8')));
 if(['normalized_data/hostplants.csv','public/hostplants.csv'].includes(p))return projectTenPriorRaw(raw);
 if(p==='src/utils/bibliographySupplement.js')return projectTenPriorBib(raw);
 return ['normalized_data/insects.csv','public/insects.csv'].includes(p)?projectElevenMothNomenclaturePriorCsv(raw):raw;
};
const sha=x=>createHash('sha256').update(x).digest('hex');
const records=x=>toObjects(parseCsv(x)).map(({__recordIndex,...r})=>r);
const pairs=new Set(f.records.map(r=>r.insect_id+'\0'+r.plant_name));
test('exact primary-source additions retain all predecessor raw records and four source entries',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));assert.equal(sha(raw),f.after_sha256);
 const old=projectEightPriorRaw(raw,{strict:true}),before=records(old),now=records(raw);assert.equal(sha(old),f.before_sha256);assert.equal(before.length,f.before_count);assert.equal(now.length,f.after_count);assert.equal(pairs.size,8);
 assert(!before.some(r=>pairs.has(r.insect_id+'\0'+r.plant_name)));assert.deepEqual(now,[...before,...f.records]);assert.deepEqual(projectEightPriorHostRows(now),before);
 const parsed=parseCsv(raw);for(const c of f.records){const r=toObjects(parsed).find(x=>x.record_id===c.record_id);for(const [k,v] of Object.entries(c))assert.throws(()=>projectEightPriorRaw(applyEdits(raw,parsed.records,[{recordIndex:r.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'-tamper'}]),{strict:true}),c.record_id+' '+k);}
 assert.throws(()=>projectEightPriorRaw(old,{strict:true}));for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(read(p)),h,p);
 const bib=read('src/utils/bibliographySupplement.js');assert.equal(sha(bib),f.bibliography.after_sha256);assert.equal(sha(projectEightPriorBib(bib,{strict:true})),f.bibliography.before_sha256);for(const e of f.bibliography.entries)assert.throws(()=>projectEightPriorBib(bib.replace(e.key,e.key+'-tamper'),{strict:true}));
});
test('eight exact host roles, all links resolve to primary pages with no taxon or life-stage inference',()=>{
 for(const r of f.records){const p=records(read('normalized_data/plant_profiles.csv')).find(x=>x.plant_name===r.plant_name);assert(p,r.plant_name);assert.equal(p.family,r.plant_family,r.plant_name);assert.equal(getHostPlantNoteCleanup(r.notes).note,r.notes);const e=f.bibliography.entries.find(x=>r.reference.startsWith(x.key));const link=e?Object.entries(e.pageLinks).find(([k])=>r.reference.endsWith(k))?.[1]:'https://publ.moth.jp/tsushin/151-200/jhj186.pdf#page=12';assert(link,r.reference);assert.equal(getSourceLink(r.reference),link,r.reference);assert.equal(getReferenceMeta(r.reference).link,link);assert.equal(getCompactReferenceMeta(r.reference).link,link);assert.equal(getPlantRecordRole({name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,reference:r.reference,notes:r.notes}),'host');}
 const unspecified=f.records.filter(r=>r.insect_id==='species-1787');assert.equal(unspecified.length,3);for(const r of unspecified){assert.equal(r.life_stage,'');assert.equal(r.plant_part,'');assert.equal(r.observation_type,'文献');}
 assert.equal(f.records.find(r=>r.insect_id==='species-1812').observation_type,'飼育（国内）');assert.equal(f.records.find(r=>r.insect_id==='species-H684').life_stage,'成虫');
});
test('new canonical reverse relationships exactly add 8 links and two indexable plant names',()=>{
 const raw=read('normalized_data/hostplants.csv'),H=records(raw),old=records(projectEightPriorRaw(raw));const y=JSON.parse(read('normalized_data/ylist-lite.json')),p=records(read('normalized_data/plant_profiles.csv'));
 const norm=r=>({name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,reference:r.reference,notes:r.notes});
 const ds=rows=>buildHostPlantDataset([...rows.reduce((m,r)=>{let x=m.get(r.insect_id);if(!x)m.set(r.insect_id,x={id:r.insect_id,name:r.insect_id,hostPlantsDetailed:[]});x.hostPlantsDetailed.push(norm(r));return m},new Map()).values()],y,p);
 const a=ds(old),b=ds(H);const expected=Object.fromEntries(f.records.map(r=>[r.plant_name,r.insect_id]));const changed=new Set([...Object.keys(a.hostPlantsMap),...Object.keys(b.hostPlantsMap)].filter(k=>JSON.stringify(a.hostPlantsMap[k])!==JSON.stringify(b.hostPlantsMap[k])));assert.deepEqual(changed,new Set(Object.keys(expected)));for(const [name,id] of Object.entries(expected)){const prior=a.hostPlantsMap[name]||[],after=b.hostPlantsMap[name];assert(!prior.includes(id));assert.deepEqual(new Set(after),new Set([...prior,id]));assert.equal(after.length,prior.length+1);}
 const before=new Set(collectPlantPageNames(a.hostPlantsMap,a.plantDetails)),after=new Set(collectPlantPageNames(b.hostPlantsMap,b.plantDetails));assert.deepEqual(new Set([...after].filter(x=>!before.has(x))),new Set(['チゴユリ','ドクダミ']));assert.deepEqual([...before].filter(x=>!after.has(x)),[]);
});
