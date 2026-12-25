import {projectButterfly7HistoricRead} from './helpers/butterfly7-production-successor.mjs';
import test from 'node:test';import fs from 'node:fs';import assert from 'node:assert/strict';import crypto from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {getPreviousInsectMetaSlug,getPreviousInsectRouteNames} from '../src/utils/insectScientificName.js';
import {buildInsectPath} from '../src/utils/insectSlug.js';
const read=p=>projectButterfly7HistoricRead(p,fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const raw=read('../data/source_audits/stigmella-sakhalinella-0055-original-2026-12-23.json'),f=JSON.parse(raw);
const rows=p=>toObjects(parseCsv(read(p))).map(({__recordIndex,...r})=>r);
test('Stigmella sakhalinella original heading and later nomenclatural revision correct only three authority fields, through stable ID and existing routes',()=>{
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'786a89c88facd791ec0110dc79099ab3ff144386ea724b9f457ae4f2743c2b2c');
 assert.equal(read('../normalized_data/insects.csv'),read('../public/insects.csv'));
 const insects=rows('../normalized_data/insects.csv'),hosts=rows('../normalized_data/hostplants.csv'),notes=rows('../normalized_data/general_notes.csv');
 const id='species-0055';
 assert.equal(insects.length,10078);
 assert.equal(insects.filter(r=>r.insect_id==='species-22707').length,0);
 assert.ok(insects.find(r=>r.insect_id==='species-22706').synonyms.includes('Olenecamptus bilobus nipponensis'));
 assert.deepEqual(insects.find(r=>r.insect_id===id),f.after);
 assert.deepEqual(Object.keys(f.before).filter(k=>f.before[k]!==f.after[k]),['author','year','scientific_name']);
 assert.equal(f.after.author,'Puplesis');assert.equal(f.after.year,'1984');assert.equal(f.after.scientific_name,'Stigmella sakhalinella Puplesis, 1984');
 assert.deepEqual(hosts.filter(r=>r.insect_id===id),f.hostplants);
 assert.deepEqual(notes.filter(r=>r.insect_id===id),f.notes);
 assert.equal(f.hostplants.length,2);assert.equal(f.notes.length,2);
 const a=Object.values(convertNormalizedDataToStandardFormat([f.before],f.hostplants,f.notes)).flat()[0];
 const b=Object.values(convertNormalizedDataToStandardFormat([f.after],f.hostplants,f.notes)).flat()[0];
 for(const [lang,expected] of [['ja',f.oldRoutes[0]],['en',f.oldRoutes[1]]]){
  assert.equal(decodeURIComponent(buildInsectPath(a,lang)),expected);assert.equal(decodeURIComponent(buildInsectPath(b,lang)),expected);
 }
 assert.deepEqual(a.hostPlantsDetailed,b.hostPlantsDetailed);assert.deepEqual(a.generalNotes,b.generalNotes);
 assert.deepEqual(a.emergenceTimeDetailed,b.emergenceTimeDetailed);
 assert.equal(a.scientificFilename,b.scientificFilename);
 assert.equal(getPreviousInsectMetaSlug(id),'stigmella-sakhalinella');
 assert.deepEqual(getPreviousInsectRouteNames(id),[]);
 assert.equal(insects.filter(r=>r.genus==='Stigmella'&&r.species==='sakhalinella').length,1);
});
