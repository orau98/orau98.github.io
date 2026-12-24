import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {restorePriorOriginalValues,applyOriginalSuccessors} from '../scripts/lib/plantOriginalSuccessors20261223.mjs';
const bytes=fs.readFileSync(new URL('../data/source_audits/plant-profile-habitat-two-2026-12-23.json',import.meta.url));
const fixture=JSON.parse(bytes);
const rows=toObjects(parseCsv(fs.readFileSync(new URL('../normalized_data/plant_profiles.csv',import.meta.url),'utf8'))).map(({__recordIndex,...row})=>row);
const exact=(input)=>{
  const map=new Map(input.map(row=>[row.profile_id,row]));
  assert.equal(map.size,input.length);
  for(const {id,before,after,evidence} of fixture.changes){
    assert.equal(id,before.profile_id);
    assert.deepEqual(after,{...before,habitat:after.habitat});
    assert.notEqual(after.habitat,before.habitat);
    assert.match(evidence.image_sha256,/^[a-f0-9]{64}$/);
    assert.deepEqual(map.get(id),after,id);
  }
};
test('two independent original-image habitat corrections retain all other fields',()=>{
  assert.equal(createHash('sha256').update(bytes).digest('hex'),'b4c295719bc8f165313ba051356945d023b8bdf5a2f4142e0cdb9f1587c5a046');
  assert.deepEqual(fixture.counts,{modified:2});
  assert.deepEqual(fixture.changes.map(c=>c.id),['plant-profile-002990','plant-profile-002106']);
  assert.equal(rows.length,4884);
  exact(rows);
  const predecessor=restorePriorOriginalValues(rows);
  for(const {id,before} of fixture.changes) assert.deepEqual(predecessor.find(r=>r.profile_id===id),before);
  applyOriginalSuccessors(predecessor);
  assert.deepEqual(predecessor,rows);
});
test('each old habitat rollback and every field mutation fail the current seal; replay fails closed on altered full row',()=>{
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
      else assert.throws(()=>restorePriorOriginalValues(mutated),/Habitat successor row changed/);
    }
  }
});
