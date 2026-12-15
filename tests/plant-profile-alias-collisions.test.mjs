import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import Papa from 'papaparse';
import {
  buildFlowerVisitPlantDataset,
  buildHostPlantDataset,
} from '../scripts/lib/dataLiteBuilders.mjs';
import { buildPlantCanonicalMaps, mergePlantEntries } from '../src/utils/plantListMerge.js';

const read = (name) => fs.readFileSync(new URL('../normalized_data/' + name, import.meta.url), 'utf8');
const ylist = JSON.parse(read('ylist-lite.json'));
const rows = Papa.parse(read('plant_profiles.csv'), { header: true, skipEmptyLines: true }).data;
// Separate headings in 日本の野生植物 第2巻, irrespective of the treatment used by other floras.
const cases = [
  ['オオバコケモモ', 'Vaccinium emarginatum', 'コケモモ', 'Vaccinium vitis-idaea'], // p.282 nos.4,5
  ['タカネヒゴタイ', 'Saussurea kaimontana', 'ヤハズヒゴタイ', 'Saussurea triptera'], // p.512 nos.29,33
  ['ハイノキ', 'Symplocos myrtacea', 'クロバイ', 'Symplocos prunifolia'], // p.250 nos.22,20
  ['サワアザミ', 'Cirsium yezoense', 'キセルアザミ', 'Cirsium sieboldii'], // pp.497/496 nos.45,28
];

for (const [name, latin, other, otherLatin] of cases) {
  test('keeps both source headings and their links: ' + name + ' / ' + other, () => {
    const profiles = rows.filter((row) => [name, other].includes(row.plant_name));
    const insects = [name, other].map((label, i) => ({
      name: ['ガ甲', 'ガ乙'][i],
      hostPlantsDetailed: [
        { name: label, lifeStage: '幼虫', plantPart: '葉' },
        { name: label, lifeStage: '成虫', plantPart: '花' },
      ],
    }));
    const original = structuredClone(ylist);
    for (const ordered of [profiles, profiles.toReversed()]) {
      const { plantDetails, aliasToCanonical, hostPlantsMap, resolvedYList } =
        buildHostPlantDataset(insects, ylist, ordered);
      assert.equal(plantDetails[name]?.scientificName, latin);
      assert.equal(plantDetails[other]?.scientificName, otherLatin);
      assert.ok(plantDetails[name].profile && plantDetails[other].profile);
      assert.ok(!plantDetails[other].additionalProfiles);
      assert.ok(!plantDetails[other].aliases.includes(name));
      assert.equal(aliasToCanonical[name], name);
      assert.equal(buildPlantCanonicalMaps(plantDetails).aliasToCanonical.get(name), name);
      assert.ok(!resolvedYList.plants[other].aliases.includes(name));
      assert.notEqual(resolvedYList.aliasToCanonical[name], other);
      const flowerVisitPlants = buildFlowerVisitPlantDataset(insects, resolvedYList);
      const expected = { [name]: ['ガ甲'], [other]: ['ガ乙'] };
      assert.deepEqual(hostPlantsMap, expected);
      assert.deepEqual(flowerVisitPlants, expected);
      assert.deepEqual(mergePlantEntries({ plantDetails, hostPlants: hostPlantsMap, flowerVisitPlants }), expected);
    }
    assert.deepEqual(ylist, original);
  });
}

test('an OCR-only disagreement, a variety, or a single heading must not invalidate a synonym', () => {
  const mk = (name, latin) => ({ plant_name: name, scientific_name: latin, habit: '低木', source: '原資料', page: '1' });
  const parent = mk('標準名', 'Rosa alba');
  for (const [incoming, recorded, both] of [
    ['Rosa alba', 'Rosa alba', true],
    ['Rosa rubra', undefined, true],
    ['Rosa rubra', 'Rosa rugosa', true],
    ['Rosa rubra var. rubra', 'Rosa rubra var. rubra', true],
    ['Rosa rubra', 'Rosa rubra', false],
  ]) {
    const source = {
      aliasToCanonical: { 別名: '標準名' },
      plants: {
        標準名: { scientificName: 'Rosa alba', aliases: ['別名'] },
        ...(recorded ? { 別名: { scientificName: recorded } } : {}),
      },
    };
    const profiles = [mk('別名', incoming), ...(both ? [parent] : [])];
    const { aliasToCanonical } = buildHostPlantDataset([], source, profiles);
    assert.equal(aliasToCanonical.別名, '標準名');
  }
});
