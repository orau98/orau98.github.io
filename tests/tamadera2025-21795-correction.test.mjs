import {projectSeventhHistoricRead} from './helpers/seventh-six-source-successor.mjs';
import {projectElevenMothNomenclaturePriorCsv} from './helpers/eleven-moth-nomenclature-successor.mjs';
import {projectHistoricalInstagramRead} from './helpers/instagram-refresh-successor.mjs';
import {projectEightPriorBib} from './helpers/eight-hosts-primary-successor.mjs';
import {projectMyricaPriorRaw} from './helpers/jhj154-myrica-gale-successor.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {getSourceLink,getReferenceMeta,getCompactReferenceMeta} from '../src/utils/sourceLinks.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {buildHostPlantDataset} from '../scripts/lib/dataLiteBuilders.mjs';
import {tamadera21795 as f,projectTamaderaPriorRaw,projectTamaderaPriorHostRows,projectTamaderaPriorNoteMap,projectTamaderaPriorBib} from './helpers/tamadera2025-21795-successor.mjs';
const read=p=>{
 const raw=projectHistoricalInstagramRead(p,projectSeventhHistoricRead(p,fs.readFileSync(new URL('../'+p,import.meta.url),'utf8')));
 return ['normalized_data/insects.csv','public/insects.csv'].includes(p)?projectElevenMothNomenclaturePriorCsv(raw):raw;
};
const sha=x=>createHash('sha256').update(x).digest('hex');
const records=x=>toObjects(parseCsv(x)).map(({__recordIndex,...r})=>r);
test('exact historical host archive and corrected note, no unrelated raw mutation',()=>{
 for(const [p,c] of Object.entries(f.changes)){
  const current=read('normalized_data/'+p);assert.equal(current,read('public/'+p));
  const raw=p==='hostplants.csv'?projectMyricaPriorRaw(current,{strict:true}):current;assert.equal(sha(raw),c.after_sha256);
  const old=projectTamaderaPriorRaw(raw,p,{strict:true}),before=records(old),now=records(raw);
  assert.equal(sha(old),c.before_sha256);assert.equal(now.length,before.length);
  assert.deepEqual(now,[...before.slice(0,c.line-1),c.after,...before.slice(c.line)]);
  if(p==='hostplants.csv'){assert.equal(now.length,22090);assert(!now.some(x=>x.record_id===c.before.record_id));assert.deepEqual(projectTamaderaPriorHostRows(now),before);}
  else{assert.equal(now.length,9422);assert.deepEqual(projectTamaderaPriorNoteMap(new Map(now.map(x=>[x.record_id,x]))),new Map(before.map(x=>[x.record_id,x])));}
  const parsed=parseCsv(raw),r=toObjects(parsed).find(x=>x.record_id===c.after.record_id);
  for(const [k,v] of Object.entries(c.after))assert.throws(()=>projectTamaderaPriorRaw(applyEdits(raw,parsed.records,[{recordIndex:r.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'-tamper'}]),p,{strict:true}),k);
  assert.throws(()=>projectTamaderaPriorRaw(old,p,{strict:true}));
 }
 for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(read(p)),h,p);
 const bib=projectEightPriorBib(read('src/utils/bibliographySupplement.js'),{strict:true});assert.equal(sha(bib),f.bib.after_sha256);assert.equal(sha(projectTamaderaPriorBib(bib,{strict:true})),f.bib.before_sha256);
 assert.throws(()=>projectTamaderaPriorBib(bib.replace(f.source.key,f.source.key+'-tamper'),{strict:true}));
});
test('corrected adult Asada leaf record, old keyaki doubt retained as history, no larval Asada or flower visit claim',()=>{
 const H=records(read('normalized_data/hostplants.csv')),N=records(read('normalized_data/general_notes.csv'));
 const rows=H.filter(x=>x.insect_id==='species-21795'),notes=N.filter(x=>x.insect_id==='species-21795');
 const oldH=f.changes['hostplants.csv'].before,newH=f.changes['hostplants.csv'].after;
 assert.deepEqual(rows,[newH]);assert.deepEqual(notes,[f.changes['general_notes.csv'].after]);
 assert.match(notes[0].content,/再確認されるまでケヤキを本種の寄主植物から除外/);
 assert.match(newH.notes,/野外摂食は未確認/);assert.equal(newH.observation_type,'飼育（国内）');assert.equal(newH.life_stage,'成虫');assert.equal(newH.plant_part,'葉');
 const norm=r=>({name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,reference:r.reference,notes:r.notes});
 assert.equal(getPlantRecordRole(norm(newH)),'host');
 const y=JSON.parse(read('normalized_data/ylist-lite.json')),p=records(read('normalized_data/plant_profiles.csv'));
 const input=H.filter(r=>['アサダ','ケヤキ'].includes(r.plant_name)).reduce((m,r)=>{let x=m.get(r.insect_id);if(!x)m.set(r.insect_id,x={id:r.insect_id,name:r.insect_id,hostPlantsDetailed:[]});x.hostPlantsDetailed.push(norm(r));return m},new Map());
 const data=buildHostPlantDataset([...input.values()],y,p);
 assert(data.hostPlantsMap['アサダ'].includes('species-21795'));assert(!data.hostPlantsMap['ケヤキ'].includes('species-21795'));
 const old=projectTamaderaPriorRaw(read('normalized_data/hostplants.csv'),'hostplants.csv'),oldRows=records(old);
 for(const name of ['アサダ','ケヤキ']){
  const a=oldRows.filter(r=>r.plant_name===name&&r.insect_id!=='species-21795'),b=H.filter(r=>r.plant_name===name&&r.insect_id!=='species-21795');assert.deepEqual(b,a);
 }
 assert.equal(oldH.plant_name,'ケヤキ');assert.equal(oldH.life_stage,'幼虫');
 for(const x of [newH,notes[0]]){
  const l=x===newH?'pp. 49–50':'p. 50';assert.equal(getSourceLink(x.reference),f.bib.entry.pageLinks[l]);assert.equal(getReferenceMeta(x.reference).link,f.bib.entry.pageLinks[l]);assert.equal(getCompactReferenceMeta(x.reference).link,f.bib.entry.pageLinks[l]);
 }
});
