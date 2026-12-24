import {projectNonCrambidae4PriorCsv} from './helpers/nonCrambidae4-successor.mjs';
import fs from 'node:fs';import test from 'node:test';import assert from 'node:assert/strict';import{parseCsv,toObjects,applyEdits}from '../scripts/lib/csvQuality.mjs';import{taxonomy10Fixture as f,projectTaxonomy10PriorCsv}from './helpers/taxonomy10-successor.mjs';import{getPreviousInsectMetaSlug,getPreviousInsectRouteNames,getVerifiedFormerTaxonSearchAliases}from '../src/utils/insectScientificName.js';import{getInsectIdByPreviousRouteName}from '../src/utils/insectScientificName.js';import{slugifyScientificLabel}from '../src/utils/englishNaming.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...r})=>r);
test('ten primary original nomenclature corrections preserve every unrelated row and require all old route/search aliases',()=>{
 const raw=read('normalized_data/insects.csv');assert.equal(raw,read('public/insects.csv'));const live=rows(projectNonCrambidae4PriorCsv(raw)),prior=rows(projectTaxonomy10PriorCsv(raw));assert.equal(live.length,f.count);assert.equal(prior.length,f.count);const m=new Map(live.map(z=>[z.insect_id,z])),b=new Map(prior.map(z=>[z.insect_id,z]));const c=new Map(f.changes.map(z=>[z.id,z]));assert.deepEqual(live,prior.map(z=>c.get(z.insect_id)?.after||z));
 const h=rows(read('normalized_data/hostplants.csv')),n=rows(read('normalized_data/general_notes.csv'));
 for(const z of f.changes){
  assert.deepEqual(m.get(z.id),z.after);assert.deepEqual(b.get(z.id),z.before);assert.equal(z.before.japanese_name,z.after.japanese_name);assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields);
  assert.equal(getPreviousInsectMetaSlug(z.id),z.route.metaSlug);assert.deepEqual(getPreviousInsectRouteNames(z.id),z.route.names);assert.deepEqual(getVerifiedFormerTaxonSearchAliases(z.id),z.route.names);for(const alias of z.route.names)assert.equal(getInsectIdByPreviousRouteName(alias),z.id);
  assert.equal(slugifyScientificLabel(z.after.scientific_name),z.route.newSlug);
  assert.deepEqual(h.filter(r=>r.insect_id===z.id),z.links?.hostplants||z.current_host_rows);
  assert.deepEqual(n.filter(r=>r.insect_id===z.id),z.links?.general_notes||z.current_note_rows);
  const parsed=parseCsv(raw),rr=toObjects(parsed).find(r=>r.insect_id===z.id);for(const [k,v] of Object.entries(z.after))assert.throws(()=>projectTaxonomy10PriorCsv(applyEdits(raw,parsed.records,[{recordIndex:rr.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));
 }
 assert.deepEqual(getVerifiedFormerTaxonSearchAliases('species-1138'),[]);assert.equal(c.size,10);assert.equal(c.get('species-2586').after.synonyms,'Striglina oceanica Inoue, 1982');for(const id of ['species-2330','species-2312','species-H946','species-H366'])assert.equal(c.get(id).after.synonyms,c.get(id).before.synonyms);
 for(const lane of ['Hauthority','A2312_2330','Striglina2586'])assert.deepEqual(JSON.parse(read('data/source_audits/taxonomy10-'+lane.toLowerCase()+'-original-2026-12-24.json')),f.changes.filter(z=>z.source_lane===lane));
});
