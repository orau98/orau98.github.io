import {projectSugiSaurisPriorNotesCsv} from './helpers/sugi-sauris5-successor.mjs';
import {projectHagapteryx10PriorCsv} from './helpers/hagapteryx10-successor.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getReferenceMeta,getSourceLink} from '../src/utils/sourceLinks.js';
import {getBibliographyEntry} from '../src/utils/bibliography.js';
import {projectInsectNotes} from '../src/utils/insectNoteRevisions.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {biology21Fixture as f,projectBiologyHostRaw,projectBiologyNotesRaw,projectBiologyHostMap,projectBiologyNotesMap} from './helpers/biology21-successor.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x.toString('utf8'))).map(({__recordIndex,...r})=>r);
test('21 independently verified source actions preserve every unaffected row, reject every rollback and distinguish plant-food/association roles',()=>{
 let total=0;
 for(const [table,rawProject,mapProject] of [['hostplants',projectBiologyHostRaw,projectBiologyHostMap],['general_notes',projectBiologyNotesRaw,projectBiologyNotesMap]]){
  const raw=read('normalized_data/'+table+'.csv');assert.equal(raw,read('public/'+table+'.csv'));const live=rows(table==="hostplants"?projectHagapteryx10PriorCsv(raw):projectSugiSaurisPriorNotesCsv(raw)),prior=rows(rawProject(raw));const m=new Map(live.map(z=>[z.record_id,z])),b=new Map(prior.map(z=>[z.record_id,z]));assert.equal(m.size,live.length);const t=f.tables[table];assert.equal(live.length,t.after_count);assert.equal(prior.length,t.before_count);assert.deepEqual(mapProject(m),b);assert.equal(live.length-prior.length,t.inserted.length);total+=t.changed.length+t.inserted.length;
  const changed=new Map(t.changed.map(v=>[v.before.record_id,v.after]));assert.deepEqual(live,[...prior.map(z=>changed.get(z.record_id)||z),...t.inserted.map(z=>z.record)]);
  for(const z of t.changed){assert.deepEqual(m.get(z.after.record_id),z.after);assert.deepEqual(b.get(z.before.record_id),z.before);const rb=new Map(m);rb.set(z.before.record_id,z.before);assert.throws(()=>mapProject(rb));for(const [k,v] of Object.entries(z.after)){const bad=new Map(m);bad.set(z.after.record_id,{...z.after,[k]:v+'tamper'});assert.throws(()=>mapProject(bad));}}
  for(const z of t.inserted){assert.deepEqual(m.get(z.record.record_id),z.record);assert.ok(!b.has(z.record.record_id));const bad=new Map(m);bad.delete(z.record.record_id);assert.throws(()=>mapProject(bad));for(const [k,v] of Object.entries(z.record)){const bad=new Map(m);bad.set(z.record.record_id,{...z.record,[k]:v+'tamper'});assert.throws(()=>mapProject(bad));}}
 }
 assert.equal(total,21);
 const revisions=JSON.parse(read('normalized_data/general_note_display_revisions.json'));
 const revFixture=f.display_revision_compatibility;
 assert.equal(revFixture.length,2);
 assert.deepEqual(JSON.parse(read('data/source_audits/biology21-bup119-original-2026-12-24.json')).display_revision_compatibility,revFixture);
 for(const z of revFixture){assert.deepEqual(revisions[z.id],z.after);assert.deepEqual(z.before[1],z.after[1]);assert.deepEqual(z.before[0].map((x,i)=>x===z.after[0][i]?null:i).filter(x=>x!==null),[4]);const now=f.tables.general_notes.changed.find(x=>x.after.record_id===z.id).after;const expected=z.before[1].map(([record_id,insect_id,note_type,content,reference,page,year])=>({record_id,insect_id,note_type,content,reference,page,year}));assert.deepEqual(projectInsectNotes([now]),expected);}

 for(const [name,original] of Object.entries(f.individual_sources)){const one=JSON.parse(read('data/source_audits/biology21-'+name.toLowerCase()+'-original-2026-12-24.json'));assert.deepEqual(one.original,original);for(const [t,v] of Object.entries(f.tables)){assert.deepEqual(one.tables[t],Object.fromEntries(['changed','inserted'].map(k=>[k,v[k].filter(z=>z.source===name)])));}}
 for(const ref of f.bibliography)assert.deepEqual(getBibliographyEntry(ref.key),ref);
 const newHosts=f.tables.hostplants.inserted.map(z=>z.record);assert.equal(newHosts.length,8);
 for(const r of newHosts){assert.equal(getPlantRecordRole({name:r.plant_name,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,notes:r.notes}),'host');assert.match(getReferenceMeta(r.reference).displayLabel,/p{1,2}\.\s*\d+/);assert(getSourceLink(r.reference));}
 const aphid=newHosts.find(r=>r.insect_id==='species-21493');assert.equal(aphid.plant_part,'花');assert.equal(aphid.life_stage,'');assert.match(aphid.notes,/花に寄生/);
 const fruit=newHosts.filter(r=>['species-3234','species-3400'].includes(r.insect_id));assert.equal(fruit.length,2);assert(fruit.every(r=>r.life_stage==='成虫'&&r.plant_part==='果実'));assert.match(fruit.find(r=>r.insect_id==='species-3400').notes,/zelleri/);
 const notes=f.tables.general_notes.inserted.map(z=>z.record);assert.equal(notes.length,3);assert(notes.every(r=>r.note_type==='生態情報'));assert.match(notes.find(r=>r.insect_id==='species-2753').content,/ガの食草を示す記録ではない/);assert.match(notes.find(r=>r.insect_id==='species-3122').content,/摂食の有無は記載されていない/);
 assert(!newHosts.some(r=>['species-2753','species-3122','species-3062'].includes(r.insect_id)));
});
