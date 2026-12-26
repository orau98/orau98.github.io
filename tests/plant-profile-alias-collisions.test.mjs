import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import Papa from 'papaparse';
import {
  buildFlowerVisitPlantDataset,
  buildHostPlantDataset,
} from '../scripts/lib/dataLiteBuilders.mjs';
import { buildPlantCanonicalMaps, mergePlantEntries } from '../src/utils/plantListMerge.js';
import { classifyPlantInsects, collectPlantRelationMembers } from '../src/utils/plantInsectRelations.js';

const read = (name) => fs.readFileSync(new URL('../normalized_data/' + name, import.meta.url), 'utf8');
const ylist = JSON.parse(read('ylist-lite.json'));
const rows = Papa.parse(read('plant_profiles.csv'), { header: true, skipEmptyLines: true }).data;

test('アオバセセリの本土と沖縄の食草を区別し、ヤンバルアワブキの甲虫をサクノキに載せない', () => {
  const hosts = Papa.parse(read('hostplants.csv'), { header: true, skipEmptyLines: true }).data;
  const plants = ['サクノキ', 'ヤンバルアワブキ'];
  const records = hosts.filter(row => plants.includes(row.plant_name));
  const insects = Papa.parse(read('insects.csv'), { header: true, skipEmptyLines: true }).data
    .filter(row => records.some(host => host.insect_id === row.insect_id))
    .map(({ insect_id: id, japanese_name: name }) => ({
      id, name,
      hostPlantsDetailed: records.filter(row => row.insect_id === id).map(row => ({
        name: row.plant_name, family: row.plant_family, lifeStage: row.life_stage,
      })),
    }));
  const expected = plant => insects.filter(i => i.hostPlantsDetailed.some(h => h.name === plant))
    .map(i => i.name).sort();
  assert.deepEqual(expected('サクノキ'), ['アオバセセリ']);
  assert.ok(expected('ヤンバルアワブキ').includes('アオバセセリ'));
  assert.ok(expected('ヤンバルアワブキ').includes('コゲチャフタモンヒゲナガカミキリ'));
  const snapshot = structuredClone(ylist);
  for (const ordered of [insects, insects.toReversed()]) {
    const { plantDetails, resolvedYList, hostPlantsMap } = buildHostPlantDataset(ordered, ylist, rows);
    assert.equal(resolvedYList.aliasToCanonical.ヤンバルアワブキ, 'フシノハアワブキ');
    assert.equal(buildPlantCanonicalMaps(plantDetails).aliasToCanonical.get('ヤンバルアワブキ'), 'フシノハアワブキ');
    assert.ok(!resolvedYList.plants.サクノキ.aliases.includes('ヤンバルアワブキ'));
    assert.ok(plantDetails.サクノキ.ambiguousAliases.includes('ヤンバルアワブキ'));
    for (const [key, sourceName] of [['サクノキ', 'サクノキ'], ['フシノハアワブキ', 'ヤンバルアワブキ']]) {
      const targetNames = plantDetails[key].aliases;
      const normalizedTargets = new Set(targetNames);
      const relationMembers = collectPlantRelationMembers({ allInsects: ordered, hostPlants: hostPlantsMap, normalizedTargets });
      const shown = classifyPlantInsects(ordered, { targetNames, normalizedTargets, relationMembers, locale: 'ja' });
      assert.deepEqual(shown.filter(i => i.hasHost).map(i => i.name).sort(), expected(sourceName));
    }
  }
  assert.deepEqual(ylist, snapshot);
});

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

test('reviewed historical homonyms are searchable separately without becoming canonical aliases', () => {
  const independentlyVerified = [
    ['チシャノキ', 'エゴノキ'],
    ['ハイノキ', 'クロバイ'],
    ['サワアザミ', 'キセルアザミ'],
    ['チョウジザクラ', 'フジモドキ'],
    ['チゴザサ', 'シマダケ'],
    ['ユウガオ', 'ヨルガオ'],
    ['グミモドキ', 'カラサイカチモドキ'],
  ];
  const original = structuredClone(ylist);
  for (const [name, target] of independentlyVerified) {
    const profiles = rows.filter((row) => [name, target].includes(row.plant_name));
    const insects = [name, target].map((label, i) => ({
      name: ['ガ甲', 'ガ乙'][i],
      hostPlantsDetailed: [
        { name: label, family: ylist.plants[label].familyJp, lifeStage: '幼虫', plantPart: '葉' },
        { name: label, family: ylist.plants[label].familyJp, lifeStage: '成虫', plantPart: '花' },
      ],
    }));
    for (const ordered of [profiles, profiles.toReversed()]) {
      const { plantDetails, aliasToCanonical, hostPlantsMap, resolvedYList } =
        buildHostPlantDataset(insects, ylist, ordered);
      assert.equal(plantDetails[name].scientificName, ylist.plants[name].scientificName);
      assert.equal(plantDetails[target].scientificName, ylist.plants[target].scientificName);
      assert.equal(aliasToCanonical[name], name);
      assert.ok(!plantDetails[target].aliases.includes(name));
      assert.ok(plantDetails[target].ambiguousAliases.includes(name));
      assert.ok(!resolvedYList.plants[target].aliases.includes(name));
      assert.ok(resolvedYList.plants[target].ambiguousAliases.includes(name));
      assert.notEqual(resolvedYList.aliasToCanonical[name], target);
      const expected = { [name]: ['ガ甲'], [target]: ['ガ乙'] };
      const flowerVisitPlants = buildFlowerVisitPlantDataset(insects, resolvedYList);
      assert.deepEqual(hostPlantsMap, expected);
      assert.deepEqual(flowerVisitPlants, expected);
      assert.deepEqual(mergePlantEntries({ plantDetails, hostPlants: hostPlantsMap, flowerVisitPlants }), expected);
      const maps = buildPlantCanonicalMaps(plantDetails);
      assert.equal(maps.aliasToCanonical.get(name), name);
      assert.equal(maps.aliasToCanonical.get(target), target);
    }
  }
  assert.deepEqual(ylist, original);
});

test('known Chigozasa host names do not create bamboo host records; old taxon remains a separate search result', () => {
  const insects = [{ name: 'ガ甲', hostPlantsDetailed: [
    { name: 'チゴザサ', family: 'イネ科', lifeStage: '幼虫', plantPart: '葉' },
  ] }];
  const { plantDetails, hostPlantsMap, resolvedYList } =
    buildHostPlantDataset(insects, ylist, rows.filter(row=>row.plant_name==='チゴザサ'));
  assert.deepEqual(hostPlantsMap, { チゴザサ: ['ガ甲'] });
  assert.equal(plantDetails.チゴザサ.scientificName, 'Isachne globosa');
  assert.equal(plantDetails.シマダケ.scientificName, 'Pleioblastus variegatus');
  assert.equal(plantDetails.シマダケ.profile, null);
  assert.deepEqual(plantDetails.シマダケ.ambiguousAliases, ['チゴザサ']);
  assert.deepEqual(mergePlantEntries({ plantDetails, hostPlants: hostPlantsMap }),
    { チゴザサ: ['ガ甲'], シマダケ: [] });
  assert.equal(resolvedYList.aliasToCanonical.コツブチゴザサ, 'チゴザサ');
  assert.equal(buildPlantCanonicalMaps(plantDetails).aliasToCanonical.get('コツブチゴザサ'), 'チゴザサ');
});

test('reviewed homonyms do not synthesize a new unrepresented taxonomy-only target page', () => {
  for (const [name, target] of [
    ['チョウジザクラ', 'フジモドキ'],
    ['ユウガオ', 'ヨルガオ'],
    ['グミモドキ', 'カラサイカチモドキ'],
  ]) {
    const insects = [{ name: 'ガ甲', hostPlantsDetailed: [
      { name, family: ylist.plants[name].familyJp, lifeStage: '幼虫', plantPart: '葉' },
    ] }];
    const { plantDetails, hostPlantsMap, resolvedYList } =
      buildHostPlantDataset(insects, ylist, rows.filter(row=>row.plant_name===name));
    assert.deepEqual(hostPlantsMap, { [name]: ['ガ甲'] });
    assert.ok(!plantDetails[target]);
    assert.ok(resolvedYList.plants[target].ambiguousAliases.includes(name));
    assert.deepEqual(mergePlantEntries({ plantDetails, hostPlants: hostPlantsMap }),
      { [name]: ['ガ甲'] });
  }
});
