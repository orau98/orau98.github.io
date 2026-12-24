import {projectMothScientific7PriorCsv} from './helpers/mothScientific7-successor.mjs';
import fs from 'node:fs';import test from 'node:test';import assert from 'node:assert/strict';import{parseCsv,toObjects,applyEdits}from '../scripts/lib/csvQuality.mjs';import{scolytinaeSafe5Fixture as f,projectScolytinaeSafe5PriorCsv}from './helpers/scolytinaeSafe5-successor.mjs';import{getPreviousInsectMetaSlug,getPreviousInsectRouteNames,getVerifiedFormerTaxonSearchAliases}from '../src/utils/insectScientificName.js';import{getInsectIdByPreviousRouteName}from '../src/utils/insectScientificName.js';import{slugifyScientificLabel}from '../src/utils/englishNaming.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...r})=>r);
test('five primary original nomenclature corrections preserve every unrelated row and require all old route/search aliases',()=>{
 const raw=read('normalized_data/insects.csv');assert.equal(raw,read('public/insects.csv'));const live=rows(projectMothScientific7PriorCsv(raw)),prior=rows(projectScolytinaeSafe5PriorCsv(raw));assert.equal(live.length,f.count);assert.equal(prior.length,f.count);const m=new Map(live.map(z=>[z.insect_id,z])),b=new Map(prior.map(z=>[z.insect_id,z]));const c=new Map(f.changes.map(z=>[z.id,z]));assert.deepEqual(live,prior.map(z=>c.get(z.insect_id)?.after||z));
 const h=rows(read('normalized_data/hostplants.csv')),n=rows(read('normalized_data/general_notes.csv'));
 for(const z of f.changes){
  assert.deepEqual(m.get(z.id),z.after);assert.deepEqual(b.get(z.id),z.before);assert.equal(z.before.japanese_name,z.after.japanese_name);assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields);
  assert.equal(getPreviousInsectMetaSlug(z.id),z.route.metaSlug);assert.deepEqual(getPreviousInsectRouteNames(z.id),z.route.names);assert.deepEqual(getVerifiedFormerTaxonSearchAliases(z.id),z.route.names);for(const alias of z.route.names)assert.equal(getInsectIdByPreviousRouteName(alias),z.id);
  assert.equal(slugifyScientificLabel(z.after.scientific_name),z.route.newSlug);
  assert.deepEqual(h.filter(r=>r.insect_id===z.id),z.links?.hostplants||z.current_host_rows);
  assert.deepEqual(n.filter(r=>r.insect_id===z.id),z.links?.general_notes||z.current_note_rows);
  const parsed=parseCsv(raw),rr=toObjects(parsed).find(r=>r.insect_id===z.id);for(const [k,v] of Object.entries(z.after))assert.throws(()=>projectScolytinaeSafe5PriorCsv(applyEdits(raw,parsed.records,[{recordIndex:rr.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));
 }

 assert.equal(c.size,5);for(const z of f.changes){assert.equal(z.after.synonyms,z.before.synonyms);assert.equal(live.filter(r=>r.scientific_name===z.after.scientific_name).length,1);assert.equal(prior.filter(r=>r.scientific_name===z.before.scientific_name).length,1)}
});
