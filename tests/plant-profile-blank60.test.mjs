import {projectHabitat55ToPriorCsv} from './helpers/plantNonblank97History.mjs';
import {projectNonblank97ToPriorCsv} from './helpers/plantNonblank97History.mjs';
import {projectBoundary3ToPriorCsv} from './helpers/plantBoundary3History.mjs';
import {projectBlank40ToPriorCsv} from './helpers/plantBlank40History.mjs';
import {projectBlank60ToPriorCsv} from './helpers/plantBlank60History.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {restorePriorOriginalValues,applyOriginalSuccessors} from '../scripts/lib/plantOriginalSuccessors20261223.mjs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const bytes=read('../data/source_audits/plant-profile-blank60-2026-12-24.json'),fixture=JSON.parse(bytes);
const rows=()=>toObjects(parseCsv(read('../normalized_data/plant_profiles.csv'))).map(({__recordIndex,...r})=>r);
test('sixty exact original botanical blank-field completions and explicit source pages, not invented height or rank',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'3b2fdb3e43a47d13adfd021ffc62a22824336fef3041ee36d709689c9bc15d84');
 assert.equal(fixture.changes.length,60);const all=rows(),by=new Map(toObjects(parseCsv(projectHabitat55ToPriorCsv(read('../normalized_data/plant_profiles.csv')))).map(({__recordIndex,...r})=>[r.profile_id,r]));
 assert.equal(by.size,4884);
 for(const c of fixture.changes){
  assert.deepEqual(by.get(c.id),c.after,c.id);assert.equal(Object.keys(c.after).length,18);
  assert.deepEqual(restorePriorOriginalValues([c.after]),[c.before]);
  const fields=Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]);
  assert.ok(fields.every(k=>['flower_period','distribution','habit','page','printed_page'].includes(k)));
  for(const field of fields.filter(k=>['flower_period','distribution','habit'].includes(k)))assert.equal(c.before[field],'',c.id+' '+field);
  assert.equal(c.after.height,c.before.height);assert.equal(c.after.scientific_name,c.before.scientific_name);
  assert.ok(c.images.length>=1&&c.images.every(i=>/^[0-9a-f]{64}$/.test(i.sha256)));
  for(const k of Object.keys(c.after).filter(k=>k!=='profile_id'))assert.throws(()=>restorePriorOriginalValues([{...c.after,[k]:c.after[k]+'tamper'}]));
 }
 const prior=restorePriorOriginalValues(all);
 applyOriginalSuccessors(prior);
 assert.deepEqual(prior,all);
});

test('strict blank60 CSV projection reproduces the old complete byte seal and rejects target rollback',()=>{
 const raw=read('../normalized_data/plant_profiles.csv');
 const predecessor=projectBlank60ToPriorCsv(projectNonblank97ToPriorCsv(raw));const projected=projectBoundary3ToPriorCsv(projectBlank40ToPriorCsv(predecessor));
 const previousSeal=JSON.parse(read('../data/source_audits/cerambycidae-original-name-fields13-2026-12-24.json')).non_target_raw_sha256['normalized_data/plant_profiles.csv'];
 assert.equal(createHash('sha256').update(projected).digest('hex'),previousSeal);
 assert.throws(()=>projectBlank60ToPriorCsv(projected));
});
