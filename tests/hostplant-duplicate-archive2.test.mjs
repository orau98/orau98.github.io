import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
import {getPlantUsage} from '../scripts/lib/plantUsage.mjs';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');
const raw=read('../data/source_audits/hostplant-duplicate-archive2-2026-12-23.json');
const fixture=JSON.parse(raw);
const hosts=toObjects(parseCsv(read('../normalized_data/hostplants.csv'))).map(({__recordIndex,...r})=>r);
const insects=toObjects(parseCsv(read('../normalized_data/insects.csv'))).map(({__recordIndex,...r})=>r);
const map=new Map(hosts.map(r=>[r.record_id,r]));
test('two original source duplicates are archived in full, and correct predecessor relationships remain exactly intact',()=>{
 assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'2cfaa5a71d7949194ba5cf56b1e20221e97e222f6048ceb4fa2d5928fd2fcf8a');
 assert.equal(read('../normalized_data/hostplants.csv'),read('../public/hostplants.csv'));
 assert.deepEqual(fixture.changes.map(c=>c.retired.record_id),['hostplant-905931','hostplant-905936']);
 for (const c of fixture.changes) {
  assert.deepEqual(Object.keys(c.retired),Object.keys(c.retained));
  assert.deepEqual(Object.values(c.retired),parseCsv(c.retired_raw_line).records[0].fields);
  assert.equal(c.retired.notes,c.retained.notes);
  assert.equal(c.retired.insect_id,c.retained.insect_id);
  assert.ok(!map.has(c.retired.record_id));
  assert.deepEqual(map.get(c.retained.record_id),c.retained);
  assert.ok(!hosts.some(r=>r.insect_id===c.retired.insect_id&&r.plant_name===c.retired.plant_name));
  assert.deepEqual(Object.keys(c.retired).filter(k=>c.retired[k]!==c.retained[k]),['record_id','plant_name','reference']);
 }
});
test('rendered host records keep only the correctly identified plant, never fabricate the generalized relation',()=>{
 const ids=new Set(fixture.changes.map(c=>c.retained.insect_id));
 const standard=data=>Object.values(convertNormalizedDataToStandardFormat(insects.filter(r=>ids.has(r.insect_id)),data.filter(r=>ids.has(r.insect_id)),[])).flat();
 const normalize=name=>String(name).replace(/（[^）]*科）$/,'');
 const a=standard([...hosts,...fixture.changes.map(c=>c.retired)]),b=standard(hosts);
 for(const c of fixture.changes){
  const predecessor=a.find(r=>r.id===c.retired.insect_id),output=b.find(r=>r.id===c.retained.insect_id);
  assert.deepEqual(predecessor.hostPlantsDetailed.map(r=>r.recordId).sort(),[c.retired.record_id,c.retained.record_id].sort());
  assert.deepEqual(output.hostPlantsDetailed.map(r=>r.recordId),[c.retained.record_id]);
  const old=getPlantUsage(predecessor,normalize),next=getPlantUsage(output,normalize);
  assert.deepEqual(new Set(old.hostPlants),new Set([c.retired.plant_name,c.retained.plant_name]));
  assert.deepEqual(next.hostPlants,[c.retained.plant_name]);
  assert.deepEqual(next.flowerPlants,old.flowerPlants);
  assert.deepEqual(next.deadLeafPlants,old.deadLeafPlants);
 }
});
