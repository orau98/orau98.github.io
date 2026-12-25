import {projectAStruct4PriorCsv} from './helpers/a-struct4-successor.mjs';
import fs from 'node:fs';import test from 'node:test';import assert from 'node:assert/strict';import{parseCsv,toObjects,applyEdits}from '../scripts/lib/csvQuality.mjs';import{aSc32Fixture as f,projectASc32PriorCsv}from './helpers/a-sc32-successor.mjs';import{getPreviousInsectMetaSlug,getPreviousInsectRouteNames,getVerifiedFormerTaxonSearchAliases}from '../src/utils/insectScientificName.js';import{getInsectIdByPreviousRouteName}from '../src/utils/insectScientificName.js';import{slugifyScientificLabel}from '../src/utils/englishNaming.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...r})=>r);
test('32 source-backed SC parenthesis corrections preserve every unrelated row and require all old route/search aliases',()=>{
 const raw=read('normalized_data/insects.csv');assert.equal(raw,read('public/insects.csv'));const live=rows(projectAStruct4PriorCsv(raw)),prior=rows(projectASc32PriorCsv(raw));assert.equal(live.length,f.count);assert.equal(prior.length,f.count);const m=new Map(live.map(z=>[z.insect_id,z])),b=new Map(prior.map(z=>[z.insect_id,z]));const c=new Map(f.changes.map(z=>[z.id,z]));assert.deepEqual(live,prior.map(z=>c.get(z.insect_id)?.after||z));
 const h=rows(read('normalized_data/hostplants.csv')),n=rows(read('normalized_data/general_notes.csv'));
 for(const z of f.changes){
  assert.deepEqual(m.get(z.id),z.after);assert.deepEqual(b.get(z.id),z.before);assert.equal(z.before.japanese_name,z.after.japanese_name);assert.equal(z.before.author,z.after.author);assert.equal(z.before.year,z.after.year);assert.deepEqual(z.changedFields,['scientific_name']);assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields);
  assert.equal(getPreviousInsectMetaSlug(z.id),z.route.metaSlug);assert.deepEqual(getPreviousInsectRouteNames(z.id),z.route.names);assert.deepEqual(getVerifiedFormerTaxonSearchAliases(z.id),z.route.names);for(const alias of z.route.names)assert.equal(getInsectIdByPreviousRouteName(alias),z.id);
  assert.equal(slugifyScientificLabel(z.after.scientific_name),z.route.newSlug);
  assert.deepEqual(h.filter(r=>r.insect_id===z.id),z.links?.hostplants||z.current_host_rows);
  assert.deepEqual(n.filter(r=>r.insect_id===z.id),z.links?.general_notes||z.current_note_rows);
  const parsed=parseCsv(raw),rr=toObjects(parsed).find(r=>r.insect_id===z.id);for(const [k,v] of Object.entries(z.after))assert.throws(()=>projectASc32PriorCsv(applyEdits(raw,parsed.records,[{recordIndex:rr.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));
 }

 assert.equal(c.size,32);for(const z of f.changes){assert.equal(z.after.synonyms,z.before.synonyms);assert.equal(live.filter(r=>r.scientific_name===z.after.scientific_name).length,1);assert.equal(prior.filter(r=>r.scientific_name===z.before.scientific_name).length,1)}
});

test('historical Sugi 12 exact source-specific SC successors, all field drift refused',async()=>{
 const {projectASc32SugiHistoricalTaxon}=await import('../scripts/lib/aSc32History.mjs');
 const ids=['species-4563','species-4569','species-4577','species-4585','species-4604','species-4638','species-4654','species-4656','species-4671','species-5398','species-5404','species-5416'];
 for(const id of ids){const c=f.changes.find(z=>z.id===id);assert.deepEqual(projectASc32SugiHistoricalTaxon(c.after),c.before);for(const [k,v] of Object.entries(c.after))if(k!=='insect_id')assert.throws(()=>projectASc32SugiHistoricalTaxon({...c.after,[k]:v+'tamper'}));assert.throws(()=>projectASc32SugiHistoricalTaxon(c.before));}
 for(const c of f.changes.filter(z=>!ids.includes(z.id)))assert.deepEqual(projectASc32SugiHistoricalTaxon(c.after),c.after);
});
