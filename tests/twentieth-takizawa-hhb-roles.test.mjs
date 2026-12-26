import {projectSourceRolesPriorRaw} from './helpers/twenty-first-source-role-successor.mjs';
import fs from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import Papa from 'papaparse';
import {createHash} from 'node:crypto';
import {takizawa,projectTakizawaPriorRaw,projectTakizawaPriorRows} from './helpers/twentieth-takizawa-successor.mjs';
import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
import {getPlantUsage} from '../scripts/lib/plantUsage.mjs';
import {getCollectionPresentation,getCollectionRecordLabel} from '../src/utils/plantCollectionPresentation.js';
import {convertNormalizedDataToStandardFormat} from '../src/utils/normalizedDataParser.js';
const sha=x=>createHash('sha256').update(x).digest('hex');
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url));
const rows=raw=>{const p=Papa.parse(raw.toString('utf8'),{header:true,skipEmptyLines:true});assert.deepEqual(p.errors,[]);return p.data;};
const canon=r=>JSON.stringify(r,Object.keys(r).sort());
const normalized=r=>({name:r.plant_name,observationType:r.observation_type,lifeStage:r.life_stage,plantPart:r.plant_part,reference:r.reference,notes:r.notes});
test('exact source-scoped roles and ranks, reversible archive, and source-qualified occurrence note preserve unrelated records',()=>{
 for(const [table,f] of Object.entries(takizawa.tables)){
  const current=read('normalized_data/'+table+'.csv');assert.deepEqual(current,read('public/'+table+'.csv'));const raw=projectSourceRolesPriorRaw(current,table);assert.equal(sha(raw),f.after_sha256);
  const prev=rows(projectTakizawaPriorRaw(raw,table,{strict:true})),curr=rows(raw);assert.equal(prev.length,f.before_count);assert.equal(curr.length,f.after_count);assert.deepEqual(projectTakizawaPriorRows(curr,table),prev);
  const c=new Map(f.rows.map(r=>[r.id,r]));assert.equal(c.size,f.rows.length);
  const expected=[...prev.filter(r=>!c.has(r.record_id)||c.get(r.record_id).after).map(r=>c.get(r.record_id)?.after??r),...f.rows.filter(x=>!x.before).map(x=>x.after)];
  assert.deepEqual(curr,expected);
  const m=new Map(curr.map(r=>[r.record_id,r]));assert.equal(m.size,curr.length);
  for(const x of f.rows){if(x.before)assert.equal(sha(canon(x.before)),x.before_sha);if(x.after){assert.equal(sha(canon(x.after)),x.after_sha);assert.deepEqual(m.get(x.id),x.after);}else assert(!m.has(x.id));}
  assert.throws(()=>projectTakizawaPriorRaw(Buffer.concat([raw,Buffer.from('\n')]),table,{strict:true}));
 }
 const hm=new Map(rows(projectSourceRolesPriorRaw(read('normalized_data/hostplants.csv'),'hostplants')).map(r=>[r.record_id,r]));
 for(const h of takizawa.unchanged_H_holds) {assert.deepEqual(hm.get(h.id),h.before);assert.equal(sha(canon(h.before)),h.before_sha);}
 const m=new Map(rows(projectSourceRolesPriorRaw(read('normalized_data/general_notes.csv'),'general_notes')).map(r=>[r.record_id,r]));
 for(const [id,d] of takizawa.unchanged_N)assert.equal(sha(canon(m.get(id))),d,id);
});
test('penetration data appear separately from feeding; broad source rank stays broad, incidental adults are not host feeding',()=>{
 const allH=rows(read('normalized_data/hostplants.csv')),allI=rows(read('normalized_data/insects.csv'));
 const m=new Map(allH.map(r=>[r.record_id,r]));
 const n=m.get('host-literature2-20261201-157');assert.equal(n.observation_type,'摂食未確認');assert.equal(n.life_stage,'');assert.equal(n.plant_part,'伐倒幹');assert.equal(getPlantRecordRole(normalized(n)),'collection');
 const insect=Object.values(convertNormalizedDataToStandardFormat(allI.filter(r=>r.insect_id===n.insect_id),allH.filter(r=>r.insect_id===n.insect_id),[])).flat()[0];assert.equal(insect.id,n.insect_id);
 const u=getPlantUsage(insect,String);assert(u.collectionPlants.includes('ミズナラ'));assert(!u.hostPlants.includes('ミズナラ'));
 assert.equal(getCollectionRecordLabel(normalized(n),'ja'),'摂食未確認');assert.match(getCollectionPresentation('ja',[normalized(n)]).qualifier,/確認した記録ではありません/);
 for(const id of ['hostplant-900799','hostplant-900794','hostplant-900798']){const r=m.get(id);assert.equal(r.plant_name,'カラスウリ類');assert.equal(r.observation_type,'文献');assert.equal(r.life_stage,'');}
 assert(!m.has('hostplant-900802'));assert(!allH.some(r=>r.insect_id==='species-H303'&&r.plant_name==='エノキ'));
 const explicit=m.get('hostplant-hhb-audit-20260712-0087');assert.equal(explicit.life_stage,'成虫');assert.equal(explicit.plant_part,'葉');
});
