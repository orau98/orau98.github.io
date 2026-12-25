import {projectButterflyJPRoutePrior} from './helpers/a-butterfly-jp-route-successor.mjs';
import {projectButterfly3PriorCsv} from './helpers/a-butterfly3-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {aButterfly4Fixture as f,projectButterfly4PriorCsv} from './helpers/a-butterfly4-successor.mjs';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {buildInsectPath,findInsectByRouteName} from '../src/utils/insectSlug.js';
const read=p=>{const raw=fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');return p.endsWith('/insects.csv')?projectButterfly3PriorCsv(raw):raw},rows=x=>toObjects(parseCsv(x)).map(({__recordIndex,...z})=>z),sha=x=>createHash('sha256').update(x).digest('hex');
test('four previously omitted White guide taxa append only fresh IDs; all historical bytes, relationships and source ledgers unchanged',()=>{
 const raw=read('normalized_data/insects.csv');assert.equal(raw,read('public/insects.csv'));const prior=rows(projectButterfly4PriorCsv(raw)),live=rows(raw);
 assert.equal(prior.length,10079);assert.equal(live.length,10083);assert.equal(new Set(live.map(r=>r.insect_id)).size,10083);
 assert.deepEqual(live,[...prior,...f.changes.map(z=>z.after)]);assert.deepEqual(f.changes.map(z=>z.id),['species-23306','species-23307','species-23308','species-23309']);
 const hosts=rows(read('normalized_data/hostplants.csv')),notes=rows(read('normalized_data/general_notes.csv')),parsed=parseCsv(raw);
 for(const z of f.changes){assert.equal(Object.keys(z.after).length,21);assert.equal(live.filter(x=>x.japanese_name===z.after.japanese_name).length,1);assert.equal(live.filter(x=>x.scientific_name===z.after.scientific_name).length,1);assert.deepEqual(hosts.filter(x=>x.insect_id===z.id),[]);assert.deepEqual(notes.filter(x=>x.insect_id===z.id),[]);assert.equal(z.after.synonyms,'');assert.equal(z.after.notes,'');assert.equal(z.after.alternative_name,'');const rr=toObjects(parsed).find(x=>x.insect_id===z.id);for(const [k,v] of Object.entries(z.after))assert.throws(()=>projectButterfly4PriorCsv(applyEdits(raw,parsed.records,[{recordIndex:rr.__recordIndex,fieldIndex:parsed.header.indexOf(k),newValue:v+'tamper'}])));}
 for(const [p,h] of Object.entries(f.protected_sha256))assert.equal(sha(p==='src/utils/insectScientificName.js'?projectButterflyJPRoutePrior(read(p)):read(p)),h,p);
});
test('all four fresh butterfly Japanese and stable ID routes are distinct from all historical taxa',()=>{
 const insects=rows(read('normalized_data/insects.csv'));
 const formatted=convertNormalizedDataToStandardFormat(insects,[],[]);
 assert(formatted);
 const routes=insects.map(r=>({id:r.insect_id,name:r.japanese_name||r.scientific_name,routeName:r.japanese_name||r.scientific_name,scientificName:r.scientific_name,type:r.family==='Hesperiidae'?'butterfly':'moth'}));
 for(const z of f.changes){const found=findInsectByRouteName(routes,z.after.japanese_name,'butterfly');assert.equal(found?.id,z.id);assert(buildInsectPath(found).includes(encodeURIComponent(z.after.japanese_name))||buildInsectPath(found).includes(z.after.japanese_name));}
});
