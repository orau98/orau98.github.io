import {projectANolaMoore9PriorRoutes} from './helpers/a-nolamoore9-successor.mjs';
import {projectAStath0993PriorCsv} from './helpers/a-stath0993-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {aRisoba4977Fixture as f,projectARisoba4977PriorCsv} from './helpers/a-risoba4977-successor.mjs';
import {getPreviousInsectMetaSlug,getPreviousInsectRouteNames,getVerifiedFormerTaxonSearchAliases,getInsectIdByPreviousRouteName} from '../src/utils/insectScientificName.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z),sha=x=>createHash('sha256').update(x).digest('hex');
test('exact single stable-ID taxon source-verified four scalar fields, not a synonym or merged taxon, no ecological links',()=>{
 const current=read('normalized_data/insects.csv');assert.equal(current,read('public/insects.csv'));const raw=projectAStath0993PriorCsv(current);const prior=rows(projectARisoba4977PriorCsv(raw)),live=rows(raw);
 assert.equal(prior.length,f.count);assert.equal(live.length,f.count);assert.deepEqual(live,prior.map(x=>x.insect_id===f.id?f.after:x));assert.deepEqual(prior.find(x=>x.insect_id===f.id),f.before);
 assert.deepEqual(Object.keys(f.before).filter(k=>f.before[k]!==f.after[k]),['species','author','year','scientific_name']);
 assert.equal(f.after.synonyms,'');assert.equal(f.before.synonyms,'');assert.equal(f.after.japanese_name,f.before.japanese_name);
 assert.equal(live.filter(x=>x.scientific_name===f.after.scientific_name).length,1);assert.equal(live.filter(x=>x.japanese_name===f.after.japanese_name).length,1);assert.equal(live.filter(x=>x.scientific_name===f.before.scientific_name).length,0);
 assert.deepEqual(live.filter(x=>x.insect_id!==f.id&&x.scientific_name.includes('yanagitai')),f.unrelated_yanagitai);
 for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(read(p)),h,p);
 for(const p of ['normalized_data/hostplants.csv','normalized_data/general_notes.csv'])assert.ok(!rows(read(p)).some(x=>x.insect_id===f.id));
 const parsed=parseCsv(raw),r=toObjects(parsed).find(x=>x.insect_id===f.id);for(const [k,v] of Object.entries(f.after))assert.throws(()=>projectARisoba4977PriorCsv(applyEdits(raw,parsed.records,[{recordIndex:r.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));
});
test('old full and bare technical URL/search aliases only, original metadata route retained, no broad species-name alias',()=>{
 assert.equal(sha(projectANolaMoore9PriorRoutes(read('src/utils/insectScientificName.js'))),f.route_after_sha256);
 assert.equal(getPreviousInsectMetaSlug(f.id),f.route.metaSlug);
 assert.deepEqual(getPreviousInsectRouteNames(f.id),f.route.names);assert.deepEqual(getVerifiedFormerTaxonSearchAliases(f.id),f.route.names);
 for(const n of f.route.names){assert.equal(getInsectIdByPreviousRouteName(n),f.id);assert(!f.after.synonyms.includes(n));}
 assert.notEqual(getInsectIdByPreviousRouteName('obscurivialis'),f.id);assert.notEqual(getInsectIdByPreviousRouteName('Risoba'),f.id);
});
