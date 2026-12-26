import test from 'node:test';
import assert from 'node:assert/strict';

import {
  assignInsectRouteNames,
  buildSpeciesBuckets,
  partitionHostplantRows,
  processInsects,
  splitPlantProfiles,
} from '../scripts/lib/dataLiteRecords.mjs';
import { getRecordBucketIndex } from '../src/utils/speciesRecordKey.js';

test('食草の行を昆虫側と植物側に分け、除いた行を理由別に数える', () => {
  const plant = { insect_id: 'a', plant_name: 'コナラ', plant_part: '葉' };
  const deadLeaf = { insect_id: 'b', plant_name: 'クサギ', plant_part: '枯れ葉' };
  const lichen = { insect_id: 'c', plant_name: '地衣類', plant_part: '' };
  const partOnly = { insect_id: 'd', plant_name: '葉', plant_part: '' };
  const latinGenus = { insect_id: 'e', plant_name: 'Ficus', plant_part: '葉' };
  assert.deepEqual(partitionHostplantRows([plant, deadLeaf, lichen, partOnly, latinGenus]), {
    // 植物でない食物も昆虫の食性としては残す。部位だけの名前はどちらにも使わない
    insectRows: [plant, deadLeaf, lichen, latinGenus],
    // 植物名の分かる枯れ葉は植物側にも残す。ラテン属名だけの植物はページが無いので外す
    plantIndexRows: [plant, deadLeaf],
    skipped: { suspicious: 2, nonPlantResource: 2, invalidPlantName: 1 },
  });
});

test('同じ分類に同名の種があるときだけ、id を URL の名前にする', () => {
  const collections = {
    moths: [
      { id: 'm1', name: 'ホソガ', type: 'moth' },
      { id: 'm2', name: 'ホソガ', type: 'moth' },
      { id: 'm3', name: 'ヤママユ', type: 'moth' },
      { id: 'm4', name: '', type: 'moth' },
      { id: 'm5', name: 'ホソガ', type: 'moth', routeName: '決まった名前' },
    ],
    butterflies: [{ id: 'b1', name: 'ヤママユ', type: 'butterfly' }],
  };
  assignInsectRouteNames(collections);
  assert.deepEqual(collections.moths.map(({ routeName }) => routeName), ['m1', 'm2', '', '', '決まった名前']);
  assert.equal(collections.butterflies[0].routeName, '');
});

test('種のバケットは id・URL の名前・和名で引け、同名が複数ある和名は曖昧（null）にする', () => {
  const records = [
    { id: 'm1', name: 'ホソガ', routeName: 'm1', type: 'moth' },
    { id: 'm2', name: 'ホソガ', routeName: 'm2', type: 'moth' },
    ...Array.from({ length: 28 }, (_, index) => ({ id: `x${index}`, name: `ガ${index}`, routeName: '', type: 'moth' })),
  ];
  const buckets = buildSpeciesBuckets(records);
  assert.equal(buckets.length, 4);
  const find = (key) => {
    const bucket = buckets[getRecordBucketIndex(key, buckets.length)];
    return bucket.keys[key] && bucket.records[bucket.keys[key]];
  };
  assert.equal(find('m2'), records[1]);
  assert.equal(find('ガ7'), records[9]);
  assert.equal(find('x7'), records[9]);
  assert.equal(find('ホソガ'), null);
  assert.equal(find('無い名前'), undefined);
});

test('発生時期が空か「不明」の記録だけ、備考にある発生時期で補う', () => {
  const generalNotes = [
    { type: '備考', content: '6月に多い' },
    { type: '成虫の発生時期', content: '5〜8月', reference: '図鑑', page: 12 },
  ];
  const [unknown, recorded] = processInsects([
    { scientificName: 'Actias artemis', emergenceTime: '不明', generalNotes },
    { scientificName: 'Actias artemis', emergenceTime: '6月', generalNotes },
  ]);
  assert.equal(unknown.emergenceTime, '5〜8月');
  assert.equal(unknown.emergenceTimeSource, '図鑑');
  assert.equal(unknown.emergenceTimeDescription, 'p.12');
  assert.equal(recorded.emergenceTime, '6月');
});

test('植物プロフィールの本文はバケットへ出し、軽量版には「番号+1」だけを残す', () => {
  const profile = { habit: '落葉高木' };
  const plantDetails = {
    キハダ: { family: 'ミカン科', profile },
    コナラ: { family: 'ブナ科', profile: null },
  };
  const { plantDetailsLite, profileBuckets, profileCount } = splitPlantProfiles(plantDetails);
  assert.equal(profileCount, 1);
  // 0 は偽の値で「本文なし」と区別できないため、1 から数える
  assert.deepEqual(plantDetailsLite.キハダ, { family: 'ミカン科', profile: 1 });
  assert.equal(profileBuckets[0].キハダ, profile);
  assert.equal(plantDetailsLite.コナラ, plantDetails.コナラ);
  assert.equal(plantDetails.キハダ.profile, profile, '元のデータは書き換えない');
});
