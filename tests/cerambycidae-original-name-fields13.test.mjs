import {projectButterfly4PriorCsv} from './helpers/a-butterfly4-successor.mjs';
import {projectText5Raw} from './helpers/standard-moth-note-text5-successor.mjs';
import {projectJhj40PriorCsv} from './helpers/jhj40-successor.mjs';
import {projectNonblank97ToPriorCsv} from './helpers/plantNonblank97History.mjs';
import {projectBlank60ToPriorCsv} from './helpers/plantBlank60History.mjs';
import {projectBlank40ToPriorCsv} from './helpers/plantBlank40History.mjs';
import {projectBoundary3ToPriorCsv} from './helpers/plantBoundary3History.mjs';
import {projectAceram13Predecessor} from '../scripts/lib/aceram13History.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {getPreviousInsectMetaSlug,getPreviousInsectRouteNames,splitInsectScientificName} from '../src/utils/insectScientificName.js';
import {findInsectByRouteName} from '../src/utils/insectSlug.js';
import {slugifyScientificLabel} from '../src/utils/englishNaming.js';
const read=p=>{const raw=fs.readFileSync(new URL(p,import.meta.url),'utf8');return p.endsWith('/insects.csv')?projectButterfly4PriorCsv(raw):raw};
const bytes=read('../data/source_audits/cerambycidae-original-name-fields13-2026-12-24.json'),fixture=JSON.parse(bytes);
const rows=p=>toObjects(parseCsv(read(p))).map(({__recordIndex,...r})=>r);
test('13 original longhorn name-component corrections keep all raw linked rows, IDs, nomenclatural rank and names exact',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'6ab0a5029b696d84f342be8c6e268d2b8e1f106323cfd86336d8b4101e8b1c32');
 assert.equal(read('../normalized_data/insects.csv'),read('../public/insects.csv'));
 const insects=rows('../normalized_data/insects.csv'),host=rows('../normalized_data/hostplants.csv'),notes=rows('../normalized_data/general_notes.csv'),by=new Map(insects.map(v=>[v.insect_id,v]));
 assert.equal(by.size,10079);assert.equal(fixture.changes.length,13);assert.equal(new Set(fixture.changes.map(c=>c.id)).size,13);
 for(const c of fixture.changes){
  assert.deepEqual(by.get(c.id),c.after,c.id);assert.equal(Object.keys(c.before).length,21);assert.equal(Object.keys(c.after).length,21);
  assert.ok(Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]).every(k=>['author','year','subspecies','scientific_name'].includes(k)));
  assert.equal(host.filter(r=>r.insect_id===c.id).length,c.links.host);
  assert.equal(notes.filter(r=>r.insect_id===c.id).length,c.links.note);
  assert.equal(c.before.synonyms,c.after.synonyms);
  assert.equal(c.before.japanese_name,c.after.japanese_name);
  assert.ok(c.evidence);
 }
 for(const [path,hex] of Object.entries(fixture.non_target_raw_sha256)){
  const raw=read('../'+path);
  const prior=path==='normalized_data/plant_profiles.csv'?projectBoundary3ToPriorCsv(projectBlank40ToPriorCsv(projectBlank60ToPriorCsv(projectNonblank97ToPriorCsv(raw)))):['normalized_data/hostplants.csv','public/hostplants.csv'].includes(path)?projectJhj40PriorCsv(Buffer.from(raw,'utf8')):path.endsWith('/general_notes.csv')?projectText5Raw(raw):raw;
  assert.equal(createHash('sha256').update(prior).digest('hex'),hex,path);
 }
 const jezo=by.get('species-23070');assert.equal(jezo.species,'nubilis');assert.equal(jezo.author,'Matsushita');
 assert.equal(by.get('species-21976').author,'(Bates)');
 assert.equal(by.get('species-21892').scientific_name,'Poecilium albicinctum (Bates, 1873)');
});
test('exact previous technical route names preserve living and historical clean paths without creating biological synonyms',()=>{
 const insects=rows('../normalized_data/insects.csv').filter(r=>r.family==='Cerambycidae').map(r=>({id:r.insect_id,name:r.japanese_name||r.scientific_name,routeName:r.japanese_name||r.scientific_name,scientificName:r.scientific_name,type:'longhornbeetle'}));
 for(const c of fixture.changes){
  assert.equal(getPreviousInsectMetaSlug(c.id),c.route.metaSlug);
  assert.deepEqual(getPreviousInsectRouteNames(c.id),c.route.names);
  assert.equal(slugifyScientificLabel(c.after.scientific_name),c.route.newSlug);
  for(const name of [c.after.scientific_name,splitInsectScientificName(c.after.scientific_name).name,...c.route.names]){
   assert.equal(findInsectByRouteName(insects,name,'longhornbeetle')?.id,c.id,name);
  }
 }
});

test('13 exact successor rows reject historical rollback and any single-field tamper',()=>{
 for(const c of fixture.changes){
  assert.deepEqual(projectAceram13Predecessor(c.after),c.before);
  assert.throws(()=>projectAceram13Predecessor(c.before));
  for(const k of Object.keys(c.after).filter(k=>k!=='insect_id'))assert.throws(()=>projectAceram13Predecessor({...c.after,[k]:c.after[k]+'tamper'}));
 }
});
