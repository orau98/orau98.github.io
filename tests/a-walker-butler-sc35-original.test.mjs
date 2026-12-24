import {projectASc32PriorCsv} from './helpers/a-sc32-successor.mjs';
import fs from 'node:fs';import test from 'node:test';import assert from 'node:assert/strict';import{parseCsv,toObjects,applyEdits}from '../scripts/lib/csvQuality.mjs';import{aWalkerButlerSc35Fixture as f,projectAWalkerButlerSc35PriorCsv}from './helpers/a-walker-butler-sc35-successor.mjs';import{getPreviousInsectMetaSlug,getPreviousInsectRouteNames,getVerifiedFormerTaxonSearchAliases}from '../src/utils/insectScientificName.js';import{getInsectIdByPreviousRouteName}from '../src/utils/insectScientificName.js';import{slugifyScientificLabel}from '../src/utils/englishNaming.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...r})=>r);
test('35 Walker/Butler source-backed SC parenthesis corrections preserve every unrelated row and require all old route/search aliases',()=>{
 const raw=read('normalized_data/insects.csv');assert.equal(raw,read('public/insects.csv'));const live=rows(projectASc32PriorCsv(raw)),prior=rows(projectAWalkerButlerSc35PriorCsv(raw));assert.equal(live.length,f.count);assert.equal(prior.length,f.count);const m=new Map(live.map(z=>[z.insect_id,z])),b=new Map(prior.map(z=>[z.insect_id,z]));const c=new Map(f.changes.map(z=>[z.id,z]));assert.deepEqual(live,prior.map(z=>c.get(z.insect_id)?.after||z));
 const h=rows(read('normalized_data/hostplants.csv')),n=rows(read('normalized_data/general_notes.csv'));
 for(const z of f.changes){
  assert.deepEqual(m.get(z.id),z.after);assert.deepEqual(b.get(z.id),z.before);assert.equal(z.before.japanese_name,z.after.japanese_name);assert.equal(z.before.author,z.after.author);assert.equal(z.before.year,z.after.year);assert.deepEqual(z.changedFields,['scientific_name']);assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields);
  assert.equal(getPreviousInsectMetaSlug(z.id),z.route.metaSlug);assert.deepEqual(getPreviousInsectRouteNames(z.id),z.route.names);assert.deepEqual(getVerifiedFormerTaxonSearchAliases(z.id),z.route.names);for(const alias of z.route.names)assert.equal(getInsectIdByPreviousRouteName(alias),z.id);
  assert.equal(slugifyScientificLabel(z.after.scientific_name),z.route.newSlug);
  assert.deepEqual(h.filter(r=>r.insect_id===z.id),z.links?.hostplants||z.current_host_rows);
  assert.deepEqual(n.filter(r=>r.insect_id===z.id),z.links?.general_notes||z.current_note_rows);
  const parsed=parseCsv(raw),rr=toObjects(parsed).find(r=>r.insect_id===z.id);for(const [k,v] of Object.entries(z.after))assert.throws(()=>projectAWalkerButlerSc35PriorCsv(applyEdits(raw,parsed.records,[{recordIndex:rr.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));
 }

 assert.equal(c.size,35);for(const z of f.changes){assert.equal(z.after.synonyms,z.before.synonyms);assert.equal(live.filter(r=>r.scientific_name===z.after.scientific_name).length,1);assert.equal(prior.filter(r=>r.scientific_name===z.before.scientific_name).length,1)}
});

test('historical audit taxonomy uses exact authenticated 15 Sugi / 2 flower SC successors; each individual field drift rejected',async()=>{
 const {projectWalkerButlerSc35HistoricalTaxon}=await import('../scripts/lib/aWalkerButlerSc35History.mjs');
 const lists={sugi:['species-4555','species-4570','species-4581','species-4632','species-4646','species-4660','species-4681','species-4688','species-4691','species-4880','species-4930','species-5405','species-5410','species-5413','species-5417'],flower:['species-4763','species-4791']};
 for(const [s,ids] of Object.entries(lists)){
  for(const id of ids){const c=f.changes.find(z=>z.id===id);assert.deepEqual(projectWalkerButlerSc35HistoricalTaxon(c.after,s),c.before);for(const [k,v] of Object.entries(c.after))if(k!=='insect_id')assert.throws(()=>projectWalkerButlerSc35HistoricalTaxon({...c.after,[k]:v+'tamper'},s));assert.throws(()=>projectWalkerButlerSc35HistoricalTaxon(c.before,s));}
  for(const c of f.changes.filter(z=>!ids.includes(z.id)))assert.deepEqual(projectWalkerButlerSc35HistoricalTaxon(c.after,s),c.after);
 }
});
