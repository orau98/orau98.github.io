import { readPlantNameAudit } from '../scripts/lib/plantNameHistory.mjs';
import {projectJhj22Predecessor} from './helpers/jhj22-successor.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import crypto from 'node:crypto';import {parseCsv,toObjects} from '../scripts/lib/csvQuality.mjs';import {getHostPlantNoteCleanup} from '../src/utils/publicHostPlantNotes.js';import {getPlantRecordRole} from '../src/utils/flowerVisitPlants.js';
const read=p=>fs.readFileSync(new URL(p,import.meta.url),'utf8');const raw=read('../data/source_audits/jhj-direct-original-conditions22-2026-12-24.json'),f=JSON.parse(raw);const exact=(r,e)=>Boolean(r)&&Object.keys(r).length===Object.keys(e).length&&Object.entries(e).every(([k,v])=>r[k]===v);const rows=p=>toObjects(parseCsv(read(p))).map(({__recordIndex,...r})=>r);const adapt=r=>({...r,name:r.plant_name,plantPart:r.plant_part,lifeStage:r.life_stage});
test('22 independently checked JHJ source conditions stay exact and do not turn host information into different roles or taxa',()=>{assert.equal(crypto.createHash('sha256').update(raw).digest('hex'),'1a53824a07d4a3fe8fe3ebede25ec6f9a33a61bde376559a8b20b6e6e9682526');assert.equal(read('../normalized_data/hostplants.csv'),read('../public/hostplants.csv'));const all=rows('../normalized_data/hostplants.csv'),by=new Map(all.map(r=>[r.record_id,r]));assert.equal(by.size,all.length);assert.equal(f.changes.length,22);assert.equal(new Set(f.changes.map(c=>c.id)).size,22);assert.equal(f.preserved_independent_rows.length,9);for(const c of f.changes){assert.ok(exact(by.get(c.id),c.after),c.id);assert.equal(Object.keys(c.before).length,9);const delta=Object.keys(c.before).filter(k=>c.before[k]!==c.after[k]);assert.ok(delta.length&&delta.every(k=>['observation_type','plant_part','life_stage','notes'].includes(k)),c.id);assert.equal(getHostPlantNoteCleanup(c.after.notes).note,c.after.notes);assert.equal(getPlantRecordRole(adapt(c.before)),getPlantRecordRole(adapt(c.after)));assert.ok(!exact(c.before,c.after));assert.ok(c.images.length&&c.images.every(e=>/^[0-9a-f]{64}$/.test(e.sha256)));for(const[k,v]of Object.entries(c.after))assert.ok(!exact({...c.after,[k]:v+'tamper'},c.after),c.id+' '+k);}
  // 船越の飼育試験とは独立した図鑑のエノコログサ。観察条件と部位だけを原頁に戻した。
  const correction = readPlantNameAudit().records.find(r => r.record_id === 'hostplant-003553');
  assert.equal(correction.printed_page, '284');
  for (const r of f.preserved_independent_rows) {
    let expected = r;
    if (r.record_id === 'hostplant-003553') {
      assert.deepEqual(correction.original, r);
      expected = { ...r, observation_type: '文献', plant_part: '' };
      assert.deepEqual(correction.reviewed, expected);
    }
    assert.ok(exact(by.get(r.record_id), expected), r.record_id);
  }
  const get=id=>by.get('hostplant-'+id);assert.equal(get('906053').plant_part,'');assert.match(get('906053').notes,/摂食部位の直接記載はない/);assert.equal(get('913418').plant_part,'新芽・新葉');assert.equal(get('906709').plant_part,'種子');assert.match(get('905999').notes,/著者はヨモギ属に特異的であると考察/);assert.equal(get('913328').plant_part,'');assert.equal(get('913243').plant_part,'');});

test('JHJ22 successor projects only exact current evidence and rejects rollback and all field mutations',()=>{
 for(const c of f.changes){
  assert.deepEqual(projectJhj22Predecessor(c.after),c.before);
  assert.throws(()=>projectJhj22Predecessor(c.before));
  for(const k of Object.keys(c.after).filter(k=>k!=='record_id'))assert.throws(()=>projectJhj22Predecessor({...c.after,[k]:c.after[k]+'tamper'}));
 }
 const unchanged=f.preserved_independent_rows[0];assert.equal(projectJhj22Predecessor(unchanged),unchanged);
});
