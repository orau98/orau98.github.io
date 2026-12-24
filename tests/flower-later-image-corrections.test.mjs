import { restoreFlowerCompletenessPreimage } from '../scripts/lib/flowerCompletenessSuccessor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseCsv, toObjects } from '../scripts/lib/csvQuality.mjs';
import { readLaterFlowerImageSuccessor, laterFlowerImageSuccessorState, restoreLaterFlowerImagePreimage } from '../scripts/lib/flowerLaterImageSuccessor.mjs';
import { flowerImageSuccessorState } from '../scripts/lib/flowerOriginalImageSuccessor.mjs';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PATH = path.join(ROOT,'normalized_data/hostplants.csv');
const SOURCE = '花を訪れる蛾たち　知られざる姿を求めて';
const load = () => toObjects(parseCsv(fs.readFileSync(PATH,'utf8')));
const relation = (r) => [r.insect_id,r.plant_name,r.life_stage,r.plant_part,r.reference].join('\0');
const counts = (rows) => {
  const m = new Map();
  for (const r of rows) m.set(relation(r),(m.get(relation(r))||0)+1);
  return m;
};
test('later original-image successor has exact source rows and preserves other records', () => {
  assert.deepEqual(fs.readFileSync(PATH),fs.readFileSync(path.join(ROOT,'public/hostplants.csv')));
  const rows=restoreFlowerCompletenessPreimage(load()), old=restoreLaterFlowerImagePreimage(rows), ledger=readLaterFlowerImageSuccessor();
  assert.deepEqual(laterFlowerImageSuccessorState(rows),{stage:'after',net:132});
  assert.deepEqual(laterFlowerImageSuccessorState(old),{stage:'before',net:0});
  assert.deepEqual(flowerImageSuccessorState(rows),{stage:'after',net:16});
  assert.equal(rows.filter(r=>r.reference===SOURCE).length,3127);
  assert.equal(old.filter(r=>r.reference===SOURCE).length,2995);
  const priorCounts=counts(old);
  for (const [key,value] of counts(rows)) assert.ok(value<=Math.max(1,priorCounts.get(key)||0),key);
  assert.deepEqual(rows.filter(r=>r.reference!==SOURCE),old.filter(r=>r.reference!==SOURCE));
  const byId=new Map(rows.map(r=>[r.record_id,r]));
  for(const {id,before,after} of ledger.changes) {
    if(after) assert.deepEqual(Object.fromEntries(Object.keys(after).map(k=>[k,byId.get(id)[k]])),after);
    else assert.equal(byId.has(id),false);
    if(before&&(!after||relation(before)!==relation(after))) {
      const matched=rows.filter(r=>relation(r)===relation(before));
      if(matched.length) {
        const restored=ledger.changes.filter(c=>c.after&&relation(c.after)===relation(before));
        assert.equal(matched.length,restored.length,id);
        assert.ok(restored.every(c=>byId.has(c.id)),id);
      }
    }
  }
  assert.equal(byId.get('hostplant-905124').plant_part,'果実');
  assert.equal(byId.get('host-flower-moths-audit-236-030').plant_name,'ヤマハゼ');
  assert.equal(byId.get('host-flower-moths-audit-238-005').plant_name,'ウド');
  assert.equal(byId.get('host-flower-moths-audit-299-005').plant_name,'アキノキリンソウ');
  for(const [id,expected] of [['species-5559',49],['species-5565',29],['species-5568',24]]) assert.equal(rows.filter(r=>r.insect_id===id&&r.reference===SOURCE&&r.life_stage==='成虫'&&r.plant_part==='花').length,expected,id);
});
test('every single reversion of the later successor is rejected', () => {
  const rows=load();
  for(const {id,before} of readLaterFlowerImageSuccessor().changes) {
    const altered=rows.filter(r=>r.record_id!==id);
    if(before) altered.push(before);
    assert.throws(()=>laterFlowerImageSuccessorState(altered),/partial or differs/,id);
  }
});
