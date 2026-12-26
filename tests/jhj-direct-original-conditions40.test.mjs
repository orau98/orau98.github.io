import { beforeAdultEcologyRows } from './helpers/adult-ecology-history.mjs';
import {projectSigeruiPriorCsv} from './helpers/tominaga2020-sigerui-successor.mjs';
import {jhj40Fixture as f,projectJhj40Predecessor,projectJhj40PriorCsv} from './helpers/jhj40-successor.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';import {getHostPlantNoteCleanup} from '../src/utils/publicHostPlantNotes.js';import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');const rows=p=>toObjects(parseCsv(read(p))).map(({__recordIndex,...r})=>r);const adapt=r=>({...r,name:r.plant_name,plantPart:r.plant_part,lifeStage:r.life_stage});
test('40 independently checked original conditions are exact and preserve independent related records and roles',()=>{
 assert.equal(read('../normalized_data/hostplants.csv'),read('../public/hostplants.csv'));
 const all=beforeAdultEcologyRows(rows('../normalized_data/hostplants.csv'),'hostplants'),by=new Map(all.map(r=>[r.record_id,r]));
 assert.equal(by.size,all.length);assert.equal(f.changes.length,40);assert.equal(f.preserved_independent_rows.length,28);
 for(const c of f.changes){assert.deepEqual(by.get(c.id),c.after,c.id);assert.equal(Object.keys(c.before).length,9);
 const delta=Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]);
 assert.ok(delta.length&&delta.every(k=>['observation_type','plant_part','life_stage','notes',...(c.id==='hostplant-913337'?['plant_family']:[])].includes(k)),c.id);
 assert.equal(getHostPlantNoteCleanup(c.after.notes).note,c.after.notes);
 assert.equal(getPlantRecordRole(adapt(c.before)),getPlantRecordRole(adapt(c.after)));
 assert.ok(c.images.length&&c.images.every(e=>/^[0-9a-f]{64}$/.test(e.sha256)));
 assert.deepEqual(projectJhj40Predecessor(c.after),c.before);
 assert.throws(()=>projectJhj40Predecessor(c.before));
 for(const k of Object.keys(c.after).filter(k=>k!=='record_id'))assert.throws(()=>projectJhj40Predecessor({...c.after,[k]:c.after[k]+'tamper'}));
 }
 for(const r of f.preserved_independent_rows){assert.deepEqual(by.get(r.record_id),r);assert.equal(projectJhj40Predecessor(r),r);}
 const get=id=>by.get('hostplant-'+id);
 assert.equal(get('913420').plant_part,'');assert.equal(get('913420').life_stage,'幼虫');
 assert.equal(get('909884').life_stage,'');assert.match(get('909884').notes,/幼虫の直接観察は記載されていない/);
 assert.equal(get('913427').plant_part,'');assert.match(get('913427').notes,/花蕾や果実に食入するか、若葉を折り曲げる/);
 assert.equal(get('913337').plant_family,'スイカズラ科');
 assert.match(by.get('host-ok23-20260711-0005').notes,/茎の心葉/);assert.equal(by.get('host-ok23-20260711-0005').observation_type,'飼育（国内）');
});

test('exact raw projection restores prior historical source hash and rejects any targeted rollback',()=>{
 const live=Buffer.from(projectSigeruiPriorCsv(read('../normalized_data/hostplants.csv')),'utf8');
 const before=projectJhj40PriorCsv(live);
 assert.notDeepEqual(before,live);
 for(const c of f.changes){assert.throws(()=>projectJhj40PriorCsv(Buffer.from(live.toString('utf8').replace(c.raw_after,c.raw_before),'utf8')));}
});
