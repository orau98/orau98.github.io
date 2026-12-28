import test from 'node:test';
import assert from 'node:assert/strict';
import { toCatalogRecord, toDetailRecord } from '../scripts/lib/dataLiteRecords.mjs';
import { buildHostPlantDataset, buildFlowerVisitPlantDataset, collectPlantPageNames } from '../scripts/lib/dataLiteBuilders.mjs';
import { isNamedSubstrateEvidence } from '../src/utils/sourceNonfeedingEvidence.js';

const marker = 'stdIII-p214-deadwood-substrate';
const base = { observationType: '文献', plantPart: '樹皮下', lifeStage: '幼虫',
  reference: '日本産蛾類標準図鑑3',
  notes: '菌類に侵された枯れ木や朽ち木の樹皮下に幼虫が孔をあける（標準図鑑Ⅲ p.214）',
  resourceType: 'substrate', sourceNonfeedingEvidence: marker, isFlowerVisit: false };
const named = [
  ['hostplant-901814', 'コナラ', 'ブナ科'],
  ['hostplant-901815', 'スダジイ', 'ブナ科'],
  ['hostplant-901816', 'ヤマザクラ', 'バラ科'],
].map(([recordId, name, family]) => ({ ...base, recordId, name, family, namedSubstrateEvidence: true }));
const generic = [
  ['hostplant-000461', '菌類に侵された枯れ木'],
  ['hostplant-000462', '朽ち木'],
].map(([recordId, name]) => ({ ...base, recordId, name, family: '' }));
const owner = { id: 'species-0910', name: 'カノコマルハキバガ', type: 'moth',
  hostPlants: [], hostPlantsDetailed: [...named, ...generic] };
const ordinary = { id: 'independent', name: '他種', type: 'moth', hostPlants: ['コナラ'],
  hostPlantsDetailed: [{ recordId: 'ordinary', name: 'コナラ', family: 'ブナ科', resourceType: 'plant',
    plantPart: '葉', lifeStage: '幼虫', observationType: '文献' }] };

test('exact compact substrate evidence survives detail-to-catalog, no generic or host edges', () => {
  assert.equal(named.every(isNamedSubstrateEvidence), true);
  assert.equal(generic.some(isNamedSubstrateEvidence), false);
  const d = toDetailRecord(owner);
  const c = toCatalogRecord(owner);
  assert.deepEqual(d.hostPlantsDetailed, [...named, ...generic]);
  assert.deepEqual(c.hostPlants, []);
  assert.deepEqual(c.flowerVisitPlants, []);
  assert.deepEqual(c.deadLeafPlants, []);
  assert.equal(Object.hasOwn(c, 'collectionRecords'), false);
  assert.deepEqual(c.substrateRecords, named.map(({ isFlowerVisit: _isFlowerVisit, ...r }) => r));
  assert.ok(c.substrateRecords.every(isNamedSubstrateEvidence));
  assert.equal(Object.hasOwn(toCatalogRecord(ordinary), 'substrateRecords'), false);
  const ds = buildHostPlantDataset([owner, ordinary]);
  assert.deepEqual(ds.hostPlantsMap, { コナラ: ['他種'] });
  assert.deepEqual(ds.deadLeafPlants, {});
  assert.deepEqual(buildFlowerVisitPlantDataset([owner, ordinary]), {});
  for (const r of named) {
    assert.deepEqual(ds.plantDetails[r.name].substrateInsects, [owner.name]);
    assert.equal(Object.hasOwn(ds.plantDetails[r.name], 'collectionInsects'), false);
  }
  assert.equal(ds.plantDetails['菌類に侵された枯れ木'], undefined);
  assert.equal(ds.plantDetails['朽ち木'], undefined);
  assert.deepEqual(new Set(collectPlantPageNames(ds.hostPlantsMap, ds.plantDetails)),
    new Set(named.map(r => r.name)));
  assert.throws(() => buildHostPlantDataset([owner, {...ordinary, name:owner.name}]), /unique nonfeeding owner/);
  assert.throws(() => buildHostPlantDataset([{...owner, id:'unrelated'}]), /unique nonfeeding owner/);
});
