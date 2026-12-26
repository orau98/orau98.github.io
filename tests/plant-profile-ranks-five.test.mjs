import {projectHabitat55ToPriorCsv} from './helpers/plantNonblank97History.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {getRetainedPlantMetaSlug} from '../scripts/lib/plantMetaSlugHistory.mjs';
import {slugifyScientificLabel} from '../scripts/lib/englishNaming.mjs';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {restorePriorOriginalValues,applyOriginalSuccessors} from '../scripts/lib/plantOriginalSuccessors20261223.mjs';
const bytes=fs.readFileSync(new URL('../data/source_audits/plant-profile-name-ranks-five-2026-12-23.json',import.meta.url));
const fixture=JSON.parse(bytes);
const rows=toObjects(parseCsv(fs.readFileSync(new URL('../normalized_data/plant_profiles.csv',import.meta.url),'utf8'))).map(({__recordIndex,...row})=>row);
const exact=(input)=>{
  const map=new Map(input.map(row=>[row.profile_id,row]));
  assert.equal(map.size,input.length);
  for(const {id,before,after,evidence} of fixture.changes){
    assert.equal(id,before.profile_id);
    assert.deepEqual(after,{...before,scientific_name:after.scientific_name});
    assert.notEqual(after.scientific_name,before.scientific_name);
    assert.match(evidence.image_sha256,/^[a-f0-9]{64}$/);
    assert.deepEqual(map.get(id),after,id);
  }
};
test('five independent original-image cultivar and infraspecific name rank corrections retain all other fields',()=>{
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'79cadda69beddbe3d8fa64b917c785bbf705f778d6d864a8edcd1ad83fff6d9f');
  assert.deepEqual(fixture.counts,{modified:5});
  assert.deepEqual(fixture.changes.map(c=>c.id),["plant-profile-000246", "plant-profile-000584", "plant-profile-000597", "plant-profile-000593", "plant-profile-000598"]);
  assert.equal(rows.length,4884);
  const priorHabitat=toObjects(parseCsv(projectHabitat55ToPriorCsv(fs.readFileSync(new URL('../normalized_data/plant_profiles.csv',import.meta.url),'utf8')))).map(({__recordIndex,...row})=>row);
  exact(priorHabitat);
  const predecessor=restorePriorOriginalValues(rows);
  for(const {id,before} of fixture.changes) assert.deepEqual(predecessor.find(r=>r.profile_id===id),before);
  applyOriginalSuccessors(predecessor);
  assert.deepEqual(predecessor,rows);
});
test('each old name rank rollback and every field mutation fail the current seal; replay fails closed on altered full row',()=>{
  for(const {id,before,after} of fixture.changes){
    const i=rows.findIndex(row=>row.profile_id===id);
    const rollback=rows.slice();rollback[i]=before;
    assert.throws(()=>exact(rollback),{name:'AssertionError'});
    for(const key of Object.keys(after)){
      const mutated=rows.slice();mutated[i]={...after,[key]:after[key]+'改変'};
      assert.throws(()=>exact(mutated),{name:'AssertionError'});
      // A mutated ID is rejected by the mandatory successor apply step;
      // other mutations must fail immediately during predecessor restore.
      if(key==='profile_id') assert.throws(()=>applyOriginalSuccessors(restorePriorOriginalValues(mutated)),/missing or repeated/);
      else assert.throws(()=>restorePriorOriginalValues(mutated),/Rank successor row changed/);
    }
  }
});

test('クワイ keeps its own former metadata filename, not オモダカ’s; other plants retain normal generator slugs',()=>{
 const c=fixture.changes.find(r=>r.id==='plant-profile-000246');
 assert.equal(slugifyScientificLabel(c.before.scientific_name),'sagittaria-trifolia');
 assert.equal(slugifyScientificLabel(c.after.scientific_name),'sagittaria-trifolia-caerulea');
 assert.equal(getRetainedPlantMetaSlug('クワイ'),'sagittaria-trifolia-2');
 assert.equal(getRetainedPlantMetaSlug('オモダカ'),'');
 for(const r of fixture.changes.filter(r=>r.id!==c.id))assert.equal(getRetainedPlantMetaSlug(r.after.plant_name),'');
 const gen=fs.readFileSync(new URL('../scripts/lib/meta/en/plantRecords.mjs',import.meta.url),'utf8');
 assert.match(gen,/const retainedSlug = getRetainedPlantMetaSlug\(canonical\);/);
 assert.match(gen,/if \(retainedSlug && slug !== retainedSlug\) throw new Error/);
});
