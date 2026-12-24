import {projectKirigaOrthosia10PriorCsv} from './helpers/kiriga-orthosia10-successor.mjs';
import fs from 'node:fs';import test from 'node:test';import assert from 'node:assert/strict';import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';import{primary12Fixture as f,projectPrimary12PriorCsv}from './helpers/primary12-successor.mjs';import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';import {getReferenceMeta,getSourceLink} from '../src/utils/sourceLinks.js';import {getBibliographyEntry} from '../src/utils/bibliography.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...r})=>r);
test('Twelve original domestic larval hosts from ten primary publications, exact source and before/after, four excluded identity/route holds',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));const live=rows(projectKirigaOrthosia10PriorCsv(raw)),prior=rows(projectPrimary12PriorCsv(raw)),m=new Map(live.map(z=>[z.record_id,z]));assert.equal(live.length,f.after_count);assert.equal(prior.length,f.before_count);assert.equal(f.inserted.length,12);assert.equal(f.held.length,4);assert.equal(f.bibliography.length,10);assert.deepEqual(live,[...prior,...f.inserted.map(z=>z.record)]);
 const insects=rows(read('normalized_data/insects.csv')),notes=rows(read('normalized_data/general_notes.csv')),profiles=rows(read('normalized_data/plant_profiles.csv'));const ylist=JSON.parse(read('normalized_data/ylist-lite.json')).plants;
 const ids=new Set(f.inserted.map(z=>z.record.insect_id));assert.equal(ids.size,12);assert(!prior.some(z=>ids.has(z.insect_id)));assert(!notes.some(z=>ids.has(z.insect_id)));
 for(const z of f.inserted){
  const r=z.record,id=r.insect_id.replace('species-','');assert.deepEqual(m.get(r.record_id),r);assert.deepEqual(JSON.parse(read('data/source_audits/primary12-'+id+'-original-2026-12-24.json')),z);
  assert.deepEqual(insects.find(v=>v.insect_id===r.insect_id),z.evidence.insect);assert.deepEqual(profiles.find(v=>v.plant_name===r.plant_name),z.evidence.plant_profile);assert.deepEqual(ylist[r.plant_name]??null,z.evidence.ylist);
  assert.equal(r.observation_type,['2722','2746','2771','2773'].includes(id)?'文献':'野外（国内）');if(r.observation_type==='文献')assert.match(r.notes,/採集状況の明記なし/);assert.equal(r.life_stage,'幼虫');assert.match(r.notes,/飼育/);assert.match(r.notes,/羽化/);assert.equal(getPlantRecordRole({name:r.plant_name,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,notes:r.notes}),'host');
  const meta=getReferenceMeta(r.reference);assert.equal(meta.key,r.reference);assert.notEqual(meta.displayLabel,r.reference);assert.equal(getSourceLink(r.reference),Object.values(z.bibliography.pageLinks)[0]);assert.match(meta.displayLabel,/p{1,2}\.\s*\d+/);assert.deepEqual(getBibliographyEntry(z.bibliography.key),z.bibliography);
  assert.throws(()=>projectPrimary12PriorCsv(raw.replace(z.raw,'')));
 }
 for(const q of f.held)assert(!live.some(z=>z.insect_id===q.insect.insect_id&&z.plant_name===q.plant));
 assert.equal(f.inserted.find(z=>z.record.insect_id==='species-2839').record.plant_part,'落下果実');assert.equal(f.inserted.find(z=>z.record.insect_id==='species-2771').record.plant_part,'花');
});
