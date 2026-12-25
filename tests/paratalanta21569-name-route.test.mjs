import {projectButterfly7HistoricRead} from './helpers/butterfly7-production-successor.mjs';
import fs from 'node:fs';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import test from 'node:test';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {buildInsectPath,findInsectByRouteName} from '../src/utils/insectSlug.js';
import {getPreviousInsectRouteNames,getReservedInsectRouteOwner} from '../src/utils/insectScientificName.js';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getPlantInsectUsage} from '../scripts/lib/plantUsage.mjs';
const read=p=>projectButterfly7HistoricRead(p,fs.readFileSync(new URL(p,import.meta.url),'utf8'));
const raw=read('../data/source_audits/paratalanta21569-name-route-2026-12-23.json');
const f=JSON.parse(raw);
const insects=toObjects(parseCsv(read('../normalized_data/insects.csv'))).map(({__recordIndex,...r})=>r);
const hosts=toObjects(parseCsv(read('../normalized_data/hostplants.csv'))).map(({__recordIndex,...r})=>r);
const [change]=f.changes;
test('original-image correction preserves the independently identified nominal species and subspecies, no relationship migration',()=>{
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'ee955cb22006c644f90a01b372721483c1385ad1d0be1bbaa92030b57d1af0da');
 assert.equal(insects.length,10078);
 assert.equal(insects.some(x=>x.insect_id==='species-22707'),false);
 assert.match(insects.find(x=>x.insect_id==='species-22706').synonyms,/Olenecamptus bilobus nipponensis Dillon & Dillon, 1948/);
 assert.equal(read('../normalized_data/insects.csv'),read('../public/insects.csv'));
 assert.deepEqual(insects.find(x=>x.insect_id===change.id),change.after);
 assert.deepEqual(insects.find(x=>x.insect_id===f.parent.insect_id),f.parent);
 assert.deepEqual(Object.keys(change.before).filter(k=>change.before[k]!==change.after[k]),['japanese_name']);
 assert.equal(f.parent.japanese_name,change.after.japanese_name);
 assert.equal(f.parent.subspecies,'');
 assert.equal(change.after.subspecies,'sasakii');
 assert.deepEqual(hosts.filter(r=>r.insect_id===change.id).map(r=>r.record_id).sort(),f.subspecies_flower_visits);
 assert.deepEqual(hosts.filter(r=>r.insect_id===f.parent.insect_id).map(r=>r.record_id),f.parent_hosts);
});
test('reserved nominal-species route and subspecies stable-ID route remain distinct before and after old alias resolution',()=>{
 const sample=[change.after,f.parent];
 const rows=convertNormalizedDataToStandardFormat(sample,hosts.filter(r=>sample.some(s=>s.insect_id===r.insect_id)),[]).moths;
 assert.equal(rows.length,2);
 const parent=rows.find(r=>r.id==='species-3142'),sub=rows.find(r=>r.id==='species-21569');
 for(const [locale,prefix] of [['ja',''],['en','/en']]){
  assert.equal(buildInsectPath(parent,locale),prefix+'/moth/'+encodeURIComponent(parent.name)+'/');
  assert.equal(buildInsectPath(sub,locale),prefix+'/moth/species-21569/');
 }
 assert.equal(getReservedInsectRouteOwner('moth',parent.name),parent.id);
 assert.equal(getReservedInsectRouteOwner('beetle',parent.name),'');
 assert.equal(getReservedInsectRouteOwner('moth','キイロフチグロノメイガ別名'),'');
 for(const records of [rows,[...rows].reverse()]){
  assert.equal(findInsectByRouteName(records,parent.name,'moth').id,parent.id);
  assert.equal(findInsectByRouteName(records,'species-21569','moth').id,sub.id);
  assert.equal(findInsectByRouteName(records,change.before.japanese_name,'moth').id,sub.id);
 }
 assert.equal(findInsectByRouteName([sub],parent.name,'moth'),null,'do not misresolve a partial collection');
 assert.deepEqual(getPreviousInsectRouteNames(sub.id),[change.before.japanese_name]);
 for(const record of parent.hostPlantsDetailed){assert.equal(getPlantRecordRole(record),'host');assert.equal(getPlantInsectUsage(sub,record.name,s=>s).host,false);}
 for(const record of sub.hostPlantsDetailed){assert.equal(getPlantRecordRole(record),'flower');assert.equal(getPlantInsectUsage(parent,record.name,s=>s).flower,false);}
});
