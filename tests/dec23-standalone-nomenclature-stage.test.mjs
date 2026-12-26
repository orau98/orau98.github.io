import {projectTakizawaPriorRows} from './helpers/twentieth-takizawa-successor.mjs';
import {projectGuard30Predecessor} from '../scripts/lib/guard30History.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import Papa from 'papaparse';
import {getPreviousInsectMetaSlug,getPreviousInsectRouteNames,splitInsectScientificName} from '../src/utils/insectScientificName.js';
import {findInsectByRouteName} from '../src/utils/insectSlug.js';
import {slugifyScientificLabel} from '../src/utils/englishNaming.js';
import {normalizeHostRecord} from '../src/utils/hostRecord.js';
import {getPlantRecordRole,isFlowerVisitRecord} from '../src/utils/flowerVisitPlants.js';
import {standaloneAphidSuccessors,projectAphidSuccessor} from './helpers/aphidNomenclatureSuccessor.mjs';
const load=(name)=>{
  const normalized=fs.readFileSync(new URL('../normalized_data/'+name,import.meta.url));
  assert.deepEqual(normalized,fs.readFileSync(new URL('../public/'+name,import.meta.url)));
  return Papa.parse(normalized.toString('utf8'),{header:true,skipEmptyLines:true}).data;
};
const bytes=fs.readFileSync(new URL('../data/source_audits/dec23-standalone-nomenclature-stage-2026-12-23.json',import.meta.url));
const ledger=JSON.parse(bytes);
const insects=load('insects.csv'),hosts=projectTakizawaPriorRows(load('hostplants.csv'),'hostplants'),notes=projectTakizawaPriorRows(load('general_notes.csv'),'general_notes');
const byInsect=new Map(insects.map(r=>[r.insect_id,r])),byHost=new Map(hosts.map(r=>[r.record_id,r]));
const exact=(row,expected)=>assert.deepEqual(row,expected);
function validate(rows,changes,key) {
  const map=new Map(rows.map(r=>[r[key],r]));assert.equal(map.size,rows.length);
  for(const c of changes){assert.ok(c.evidence);assert.equal(c.id,c.before[key]);assert.equal(c.id,c.after[key]);assert.notDeepEqual(c.before,c.after);exact(key==='insect_id'&&standaloneAphidSuccessors.has(c.id)?projectAphidSuccessor(map.get(c.id),c.id,c.after):map.get(c.id),c.after);}
}
test('exact 16 independent name corrections and three explicit adult stage records, with untouched original links',()=>{
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),'dcf81874eb41377b6a837d555d6e0a9499bc020cb95981fb04411c4da424e67a');
  assert.equal(ledger.insect_changes.length,16);
  assert.equal(ledger.host_changes.length,3);
  validate(insects,ledger.insect_changes,'insect_id');
  validate(hosts,ledger.host_changes,'record_id');
  for(const c of ledger.insect_changes){
    const hr=hosts.filter(r=>r.insect_id===c.id),nr=notes.filter(r=>r.insect_id===c.id);
    if(c.linked){
      assert.deepEqual(hr.map(projectGuard30Predecessor),c.linked.hostplants);
      assert.deepEqual(nr,c.linked.general_notes);
    }else{
      assert.equal(hr.length,c.hosts);
      assert.equal(nr.length,c.notes);
    }
    assert.equal(c.before.japanese_name,c.after.japanese_name);
  }
  for(const c of ledger.host_changes){
    assert.deepEqual({...c.before,life_stage:'成虫'},c.after);
    const row=normalizeHostRecord(byHost.get(c.id));
    assert.equal(row.lifeStage,'成虫');
    assert.equal(row.observationType,'飼育');
    assert.equal(getPlantRecordRole(row),'host');
    assert.equal(isFlowerVisitRecord(row),false);
  }
});
test('old route is technical only; corrected accepted scientific names and actual new authorities remain',()=>{
  const profiles=insects.map(r=>({id:r.insect_id,name:r.japanese_name||r.scientific_name,routeName:r.japanese_name||r.scientific_name,scientificName:r.scientific_name,type:r.family==='Aphididae'?'aphid':'leafbeetle'}));
  for(const c of ledger.insect_changes){
    const current=byInsect.get(c.id);
    assert.equal(getPreviousInsectMetaSlug(c.id),c.technical_route.oldSlug);
    assert.equal(slugifyScientificLabel(current.scientific_name),c.technical_route.newSlug);
    assert.deepEqual(getPreviousInsectRouteNames(c.id),c.technical_route.names);
    for(const name of c.technical_route.names)assert.equal(findInsectByRouteName(profiles,name)?.id,c.id,name);
    assert.equal(findInsectByRouteName(profiles,current.scientific_name)?.id,c.id);
    assert.equal(findInsectByRouteName(profiles,splitInsectScientificName(current.scientific_name).name)?.id,c.id);
    if(c.route?.noSynonymForTypo)assert.equal(current.synonyms,c.before.synonyms);
    if(c.linked)assert.equal(current.synonyms,c.before.synonyms);
  }
});
test('each individual old name, old stage or invented unrelated field fails the exact gate',()=>{
  for(const c of ledger.insect_changes) {
    assert.throws(()=>validate(insects.map(r=>r.insect_id===c.id?c.before:r),ledger.insect_changes,'insect_id'));
    assert.throws(()=>validate(insects.map(r=>r.insect_id===c.id?{...r,notes:'未確認'}:r),ledger.insect_changes,'insect_id'));
  }
  for(const c of ledger.host_changes)assert.throws(()=>validate(hosts.map(r=>r.record_id===c.id?c.before:r),ledger.host_changes,'record_id'));
});
