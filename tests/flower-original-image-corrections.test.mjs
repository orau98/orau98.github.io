import { restoreFlowerCompletenessPreimage } from '../scripts/lib/flowerCompletenessSuccessor.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { parseCsv, toObjects } from '../scripts/lib/csvQuality.mjs';
import { flowerImageSuccessorState, readFlowerImageSuccessor, restoreFlowerImagePreimage } from '../scripts/lib/flowerOriginalImageSuccessor.mjs';

import { restoreLaterFlowerImagePreimage } from '../scripts/lib/flowerLaterImageSuccessor.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = '花を訪れる蛾たち　知られざる姿を求めて';
const HOST = path.join(ROOT, 'normalized_data/hostplants.csv');
const load = () => toObjects(parseCsv(fs.readFileSync(HOST, 'utf8')));
const relation = (r) => [r.insect_id, r.plant_name, r.life_stage, r.plant_part, r.reference].join('\0');

test('original-image successor preserves all exact current rows and independent visits', () => {
  assert.deepEqual(fs.readFileSync(HOST), fs.readFileSync(path.join(ROOT, 'public/hostplants.csv')));
  const rows = restoreLaterFlowerImagePreimage(restoreFlowerCompletenessPreimage(load()));
  const ledger = readFlowerImageSuccessor();
  assert.deepEqual(flowerImageSuccessorState(rows), { stage: 'after', net: 16 });
  assert.equal(rows.filter((row) => row.reference === SOURCE).length, 2995);
  const before = restoreFlowerImagePreimage(rows);
  assert.equal(before.filter((row) => row.reference === SOURCE).length, 2979);
  assert.deepEqual(flowerImageSuccessorState(before), { stage: 'before', net: 0 });
  const count = (input) => {
    const m = new Map();
    for (const row of input) m.set(relation(row), (m.get(relation(row)) || 0) + 1);
    return m;
  };
  const beforeCounts = count(before);
  for (const [key, value] of count(rows)) assert.ok(value <= Math.max(1, beforeCounts.get(key) || 0), key);
  for (const [id, adultExpected, larvaExpected] of [
    ['species-4206',15,3],['species-4232',55,1],['species-4324',3,0],
    ['species-4418',13,8],['species-4428',32,2],['species-3293',5,1],
    ['species-3254',12,1],['species-3554',2,1],
  ]) {
    assert.equal(rows.filter((r) => r.insect_id === id && r.reference === SOURCE && r.life_stage === '成虫').length, adultExpected, id);
    assert.equal(rows.filter((r) => r.insect_id === id && r.life_stage === '幼虫').length, larvaExpected, id);
  }
  const byId = new Map(rows.map((r) => [r.record_id,r]));
  for (const id of ['hostplant-903641','hostplant-903629','hostplant-001573','hostplant-001574','hostplant-001575','hostplant-001606','hostplant-903745','hostplant-903063','hostplant-903065','hostplant-903903','hostplant-903917']) assert.ok(byId.has(id), id);
  // Old wrong species/plant/source pairs must not reappear via another ID.
  for (const change of ledger.changes.filter(({ before: old, after }) => old && (!after || relation(old) !== relation(after)))) {
    if (!rows.some((r) => relation(r) === relation(change.before))) continue;
    // A pair retained independently by the correction itself must be one of the exact successor rows.
    const preserved = ledger.changes.filter(({ after }) => after && relation(after) === relation(change.before));
    assert.ok(preserved.length, change.id);
    assert.equal(rows.filter((r) => relation(r) === relation(change.before)).length, preserved.length, change.id);
    assert.ok(preserved.every(({ id }) => byId.has(id)), change.id);
  }
});

test('a single reverted or invented successor row is rejected', () => {
  const rows = restoreLaterFlowerImagePreimage(restoreFlowerCompletenessPreimage(load()));
  for (const { id, before } of readFlowerImageSuccessor().changes) {
    const altered = rows.filter((row) => row.record_id !== id);
    if (before) altered.push(before);
    assert.throws(() => flowerImageSuccessorState(altered), /partial or differs/);
  }
});

test('the historic audit check accepts the sealed successor without changing current data', () => {
  const before = fs.readFileSync(HOST);
  const result = spawnSync(process.execPath, [path.join(ROOT, 'scripts/apply-flower-visiting-moths-audit.mjs'), '--check'], { cwd:ROOT,encoding:'utf8' });
  assert.equal(result.status, 0, result.stderr || result.stdout);
  assert.deepEqual(fs.readFileSync(HOST), before);
});
