import assert from 'node:assert/strict';
import test from 'node:test';
import { buildInsectStructuredData, buildPlantStructuredData } from '../src/utils/speciesStructuredData.js';

const example = {
  id: 'species-1234',
  name: '和名',
  scientificName: 'Genus species (Author, 1900)',
  classification: { genus: '別属', family: 'Family', familyJapanese: '和名科', subfamily: 'Subfamily', subfamilyJapanese: '和名亜科' },
  hostPlants: 'クヌギ、コナラ，クヌギ；クリ;カシ',
};

for (const [type, ranks, category, hosts] of [
  ['moth', ['別属', 'Subfamily', 'Family', '鱗翅目'], '和名科', '食草'],
  ['butterfly', ['別属', 'Subfamily', 'Family', '鱗翅目'], '和名科', '食草'],
  ['beetle', ['別属', 'Subfamily', 'Family', '鞘翅目'], 'Family', '食草'],
  ['longhornbeetle', ['別属', 'Subfamily', 'Family', '鞘翅目'], 'Family', '食草'],
  ['barkbeetle', ['別属', '和名亜科', '和名科', 'コウチュウ目'], '和名科 / 和名亜科', '寄主植物'],
  ['leafbeetle', ['Genus', 'ハムシ科', '鞘翅目'], 'ハムシ科', '食草'],
  ['aphid', ['別属', '和名科', 'カメムシ目'], '和名科', '寄主植物'],
]) {
  test(`${type} の構造化データで分類階級・食草の件数・リンクを保つ`, () => {
    const data = buildInsectStructuredData({ ...example, type });
    assert.deepEqual(data.classification.parentTaxon.map((entry) => entry.name), ranks);
    assert.equal(data.additionalProperty[2].value, category);
    assert.deepEqual(data.additionalProperty[3], { '@type': 'PropertyValue', name: hosts + '数', value: 4 });
    assert.match(data.description, /クヌギ、コナラ、クリなど4/);
    assert.equal(data.hasEcologicalInteraction.length, 4);
    assert.equal(data.hasEcologicalInteraction[0].interactionType,
      type === 'barkbeetle' ? 'host plant association' : 'herbivory');
    assert.equal(decodeURIComponent(new URL(data.url).pathname), `/${type}/和名/`);
    assert.equal(data.breadcrumb.itemListElement[2].item, data.url);
    assert.match(data.image.url, /Genus_species\.1024\.webp$/);
  });
}

test('訪花だけの詳細記録から旧形式の食草を復活させず、食害は表示名で集計する', () => {
  const visit = { name: 'リョウブ', lifeStage: '成虫', plantPart: '花' };
  const insect = { ...example, type: 'leafbeetle', hostPlantsDetailed: [visit] };
  const visitsOnly = buildInsectStructuredData(insect);
  assert.equal(visitsOnly.additionalProperty[3].value, 0);
  assert.ok(!('hasEcologicalInteraction' in visitsOnly));

  const feeding = { ...visit, name: 'ミソハギ', displayName: 'ミソハギ（ミソハギ科）', notes: '花を食害した' };
  const data = buildInsectStructuredData({ ...insect, hostPlantsDetailed: [visit, feeding, feeding] });
  assert.deepEqual(data.hasEcologicalInteraction.map((r) => r.participantOrganism.name), [feeding.displayName]);
});

test('ハムシだけに発生時期と出典を付け、不明な時期は載せない', () => {
  const insect = { ...example, type: 'leafbeetle', emergenceTime: '5月', source: '図鑑' };
  const data = buildInsectStructuredData(insect);
  assert.match(data.lifeCycle.description, /5月/);
  assert.equal(data.citation.name, '図鑑');
  assert.ok(!buildInsectStructuredData({ ...insect, emergenceTime: '不明' }).lifeCycle);
  const other = buildInsectStructuredData({ ...insect, type: 'moth' });
  assert.ok(!other.lifeCycle && !other.citation);
});

test('旧分類のURLから開いてもリンク先は現行の分類と固有の名前を使う', () => {
  const data = buildInsectStructuredData({ ...example, type: 'moth', routeName: example.id }, 'butterfly');
  assert.match(data.description, /蝶の一種/);
  assert.equal(new URL(data.url).pathname, '/moth/species-1234/');
});

test('植物の別名と正規URLを区別し、関連昆虫と学名がない場合も扱う', () => {
  const plant = { name: '別名', canonicalName: 'クヌギ' };
  const data = buildPlantStructuredData(plant);
  assert.deepEqual(data.alternateName, ['別名']);
  assert.deepEqual(data.additionalProperty.map((entry) => entry.value), ['別名', 0]);
  assert.equal(decodeURIComponent(new URL(data.url).pathname), '/plant/クヌギ/');
  const full = buildPlantStructuredData({ ...plant, scientificName: 'Quercus acutissima', family: 'ブナ科' }, [example]);
  assert.equal(full.classification.parentTaxon[0].name, 'Quercus');
  assert.equal(full.hasEcologicalInteraction[0].participantOrganism.scientificName, example.scientificName);
  assert.equal(full.breadcrumb.itemListElement[2].item, full.url);
});
