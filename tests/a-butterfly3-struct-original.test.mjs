import {projectButterflyJPRoutePrior} from './helpers/a-butterfly-jp-route-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {aButterfly3Fixture as f,projectButterfly3PriorCsv} from './helpers/a-butterfly3-successor.mjs';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {buildInsectPath,findInsectByRouteName} from '../src/utils/insectSlug.js';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z),sha=x=>createHash('sha256').update(x).digest('hex');
test('three distinct previously omitted White guide taxa append only fresh IDs; protect all 10083 earlier rows and exact links',()=>{
 const raw=read('normalized_data/insects.csv');assert.equal(raw,read('public/insects.csv'));const prior=rows(projectButterfly3PriorCsv(raw)),live=rows(raw);
 assert.equal(prior.length,10083);assert.equal(live.length,10086);assert.equal(new Set(live.map(r=>r.insect_id)).size,10086);
 assert.deepEqual(live,[...prior,...f.changes.map(z=>z.after)]);assert.deepEqual(f.changes.map(z=>z.id),['species-23310','species-23311','species-23312']);
 const hosts=rows(read('normalized_data/hostplants.csv')),notes=rows(read('normalized_data/general_notes.csv')),parsed=parseCsv(raw);
 for(const z of f.changes){assert.equal(Object.keys(z.after).length,21);assert.equal(live.filter(x=>x.japanese_name===z.after.japanese_name).length,1);assert.equal(live.filter(x=>x.scientific_name===z.after.scientific_name).length,1);assert.deepEqual(hosts.filter(x=>x.insect_id===z.id),[]);assert.deepEqual(notes.filter(x=>x.insect_id===z.id),[]);assert.equal(z.after.synonyms,'');assert.equal(z.after.notes,'');assert.equal(z.after.alternative_name,'');const rr=toObjects(parsed).find(x=>x.insect_id===z.id);for(const [k,v] of Object.entries(z.after))assert.throws(()=>projectButterfly3PriorCsv(applyEdits(raw,parsed.records,[{recordIndex:rr.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));}
 for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(p==='src/utils/insectScientificName.js'?projectButterflyJPRoutePrior(read(p)):read(p)),h,p);
});
test('three new profiles are actual butterfly runtime records, distinct JP/name and stable ID, no biological links invented',()=>{
 const formatted=convertNormalizedDataToStandardFormat(rows(read('normalized_data/insects.csv')),rows(read('normalized_data/hostplants.csv')),rows(read('normalized_data/general_notes.csv')));
 for(const z of f.changes){const found=findInsectByRouteName(formatted.butterflies,z.after.japanese_name,'butterfly');assert.equal(found?.id,z.id);assert.equal(formatted.butterflies.find(r=>r.id===z.id)?.scientificName,z.after.scientific_name);assert.equal(found.type,'butterfly');assert.deepEqual(found.hostPlants,[]);assert.deepEqual(found.hostPlantsDetailed,[]);assert.deepEqual(found.generalNotes,[]);assert.equal(buildInsectPath(found,'ja'),'/butterfly/'+encodeURIComponent(z.after.japanese_name)+'/');assert.equal(buildInsectPath(found,'en'),'/en/butterfly/'+encodeURIComponent(z.after.japanese_name)+'/');}
});
