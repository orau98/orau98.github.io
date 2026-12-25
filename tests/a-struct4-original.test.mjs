import {projectARisoba4977PriorCsv} from './helpers/a-risoba4977-successor.mjs';
import {projectManoTeradaProtectedCsv} from './helpers/mano-terada2013-successor.mjs';
import {projectCScope32PriorCsv} from './helpers/c-scope32-successor.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import{createHash}from'node:crypto';
import{parseCsv,toObjects,applyEdits}from'../scripts/lib/csvQuality.mjs';
import{aStruct4Fixture as f,projectAStruct4PriorCsv}from'./helpers/a-struct4-successor.mjs';
import{getPreviousInsectMetaSlug,getPreviousInsectRouteNames,getVerifiedFormerTaxonSearchAliases,getInsectIdByPreviousRouteName}from'../src/utils/insectScientificName.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...r})=>r);
const sha=x=>createHash('sha256').update(x).digest('hex');
test('four source verified stable-ID taxa correct only exact fields and retain every linked record',()=>{
 const current=read('normalized_data/insects.csv');assert.equal(current,read('public/insects.csv'));const raw=projectARisoba4977PriorCsv(current);
 const live=rows(raw),prior=rows(projectAStruct4PriorCsv(raw));assert.equal(live.length,f.count);assert.equal(prior.length,f.count);
 const m=new Map(live.map(z=>[z.insect_id,z])),b=new Map(prior.map(z=>[z.insect_id,z])),c=new Map(f.changes.map(z=>[z.id,z]));assert.equal(c.size,4);
 assert.deepEqual(live,prior.map(z=>c.get(z.insect_id)?.after||z));
 for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(p.endsWith('/general_notes.csv')?projectCScope32PriorCsv(read(p)):projectManoTeradaProtectedCsv(p,read(p))),h,p);
 const h=rows(read('normalized_data/hostplants.csv')),n=rows(read('normalized_data/general_notes.csv'));
 assert.equal(f.changes.reduce((s,z)=>s+z.links.hostplants.length+z.links.general_notes.length,0),8);
 for(const z of f.changes){
  assert.deepEqual(m.get(z.id),z.after);assert.deepEqual(b.get(z.id),z.before);
  assert.equal(z.after.synonyms,z.before.synonyms);assert.equal(z.after.japanese_name,z.before.japanese_name);
  assert.deepEqual(Object.keys(z.before).filter(k=>z.before[k]!==z.after[k]),z.changedFields);
  assert.equal(live.filter(r=>r.scientific_name===z.after.scientific_name).length,1);
  assert.equal(prior.filter(r=>r.scientific_name===z.before.scientific_name).length,1);
  assert.deepEqual(h.filter(r=>r.insect_id===z.id),z.links.hostplants);assert.deepEqual(n.filter(r=>r.insect_id===z.id),z.links.general_notes);
  assert.equal(getPreviousInsectMetaSlug(z.id),z.route.metaSlug);assert.deepEqual(getPreviousInsectRouteNames(z.id),z.route.names);assert.deepEqual(getVerifiedFormerTaxonSearchAliases(z.id),z.route.names);
  for(const alias of z.route.names){assert.equal(getInsectIdByPreviousRouteName(alias),z.id);assert(!z.after.synonyms.includes(alias));}
  const parsed=parseCsv(raw),rr=toObjects(parsed).find(r=>r.insect_id===z.id);
  for(const [k,v] of Object.entries(z.after))assert.throws(()=>projectAStruct4PriorCsv(applyEdits(raw,parsed.records,[{recordIndex:rr.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));
 }
});
