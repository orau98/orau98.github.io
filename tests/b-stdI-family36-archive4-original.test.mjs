import {projectManoTeradaPriorHostCsv} from './helpers/mano-terada2013-successor.mjs';
import fs from 'node:fs';import assert from 'node:assert/strict';import test from 'node:test';import {createHash} from 'node:crypto';
import {parseCsv,toObjects,applyEdits} from '../scripts/lib/csvQuality.mjs';
import {bStdIFamily36Fixture as f,projectBStdIFamily36PriorCsv} from './helpers/b-stdI-family36-successor.mjs';
import {buildHostPlantDataset} from '../scripts/lib/dataLiteBuilders.mjs';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8'),sha=s=>createHash('sha256').update(s).digest('hex');
const rows=s=>toObjects(parseCsv(s)).map(({__recordIndex,...r})=>r);
test('36 exact family literal scope corrections and 4 reversible unsupported source-only archives, no other changes',()=>{
 const raw=read('normalized_data/hostplants.csv');assert.equal(raw,read('public/hostplants.csv'));const before=rows(projectBStdIFamily36PriorCsv(raw)),after=rows(projectManoTeradaPriorHostCsv(raw));assert.equal(before.length,21900);assert.equal(after.length,21896);
 assert.deepEqual(f.counts,{modified:36,archived:4,additions:0});const edits=new Map(f.changes.map(x=>[x.before.record_id,x.after])),arch=new Set(f.archive.map(x=>x.before.record_id));
 assert.equal(edits.size,36);assert.equal(arch.size,4);
 assert.deepEqual(after,before.filter(r=>!arch.has(r.record_id)).map(r=>edits.get(r.record_id)||r));
 const b=new Map(before.map(r=>[r.record_id,r])),a=new Map(after.map(r=>[r.record_id,r]));const families=new Set();
 for(const x of f.changes){assert.deepEqual(x.after,{...x.before,plant_name:x.after.plant_name,plant_family:x.after.plant_family});assert.equal(x.after.plant_name,x.after.plant_family);assert.ok(x.after.plant_name.endsWith('科'));assert.equal(x.after.reference,'日本産蛾類標準図鑑1');assert.deepEqual(a.get(x.after.record_id),x.after);assert.deepEqual(b.get(x.before.record_id),x.before);families.add(x.after.plant_name);assert.equal(after.filter(r=>r.insect_id===x.after.insect_id&&r.plant_name===x.after.plant_name).length,1);}
 assert.equal(families.size,22);
 for(const x of f.archive){assert.ok(!a.has(x.before.record_id));assert.deepEqual(b.get(x.before.record_id),x.before);assert.equal(x.before.reference,'日本産蛾類標準図鑑1');assert.throws(()=>projectBStdIFamily36PriorCsv(raw+x.beforeRaw));}
 assert.deepEqual(a.get('record-7595'),b.get('record-7595'));assert.ok(a.has('record-7595'));
});
test('all 40 exact historical screened coverage entries retained and authenticated, no source audit rewrite',()=>{
 const path='data/source_audits/japanese-standard-moth-guides-hostplant-integrity-2026-07-12.json',raw=read(path);assert.equal(sha(raw),f.historical_guard_sha256[path]);const cov=new Map(JSON.parse(raw).coverage_rows.map(r=>[r.record_id,r]));
 for(const x of [...f.changes,...f.archive]){assert.deepEqual(x.historicalCoverage,cov.get(x.before.record_id));assert.equal(sha(JSON.stringify(x.before)),x.historicalCoverage.row_sha256);assert.equal(x.historicalCoverage.action_audit_id,'');assert.match(x.image_sha256,/^[a-f0-9]{64}$/);}
 const rawHost=read('normalized_data/hostplants.csv');assert.throws(()=>projectBStdIFamily36PriorCsv(projectBStdIFamily36PriorCsv(rawHost)));
 const parsed=parseCsv(rawHost),by=new Map(toObjects(parsed).map(r=>[r.record_id,r]));
 for(const x of f.changes)for(const [field,value] of Object.entries(x.after)){const r=by.get(x.after.record_id);assert.throws(()=>projectBStdIFamily36PriorCsv(applyEdits(rawHost,parsed.records,[{recordIndex:r.__recordIndex,fieldIndex:parsed.header.indexOf(field),newValue:value+'tamper'}])));}
});
test('the family aggregates have no species identity or manufactured botanical profile',()=>{
 const current=rows(read('normalized_data/hostplants.csv')),profiles=rows(read('normalized_data/plant_profiles.csv')),y=JSON.parse(read('normalized_data/ylist-lite.json'));
 const grouped=new Map();for(const r of current){const i=grouped.get(r.insect_id)||{name:r.insect_id,hostPlantsDetailed:[]};i.hostPlantsDetailed.push({name:r.plant_name,family:r.plant_family,observationType:r.observation_type,plantPart:r.plant_part,lifeStage:r.life_stage,reference:r.reference,notes:r.notes});grouped.set(r.insect_id,i);}
 const data=buildHostPlantDataset([...grouped.values()],y,profiles);
 for(const x of f.changes){const name=x.after.plant_name,d=data.plantDetails[name];assert.equal(d.familyName,name);assert.ok(!d.scientificName);assert.ok(!d.profile);assert.equal(data.aliasToCanonical[name],name);assert.ok(data.hostPlantsMap[name].includes(x.after.insect_id));}
});
