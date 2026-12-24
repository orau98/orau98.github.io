import assert from 'node:assert/strict';
import test from 'node:test';
import { getLegacyHostNotes, getRemainingHostNote } from '../src/utils/insectHostNotes.js';
import { getDetailHostNames, groupByPhoto, groupRelatedInsects, indexInsectsByName, resolveRelatedInsectGroups, groupResolvedRelatedCards } from '../src/utils/relatedInsects.js';

test('食草の照合は詳細記録の名前を優先し、訪花・基質・不明と科名を除く', () => {
  const insect = {
    hostPlants: '旧名；ウメ、ウメ,不明',
    hostPlantsDetailed: [
      { name: 'リョウブ', lifeStage: '成虫', plantPart: '花' },
      { name: 'コナラ', plantPart: '枯れ葉' },
      { name: 'クヌギ（ブナ科）', displayName: 'クヌギの葉' },
      { name: 'クヌギ' },
      { name: '不明' },
    ],
  };
  assert.deepEqual(getDetailHostNames(insect), ['クヌギ']);
  assert.deepEqual(getDetailHostNames({ ...insect, hostPlantsDetailed: [] }), ['旧名', 'ウメ']);
  assert.deepEqual(getDetailHostNames({ hostPlants: ['不明', 'ブナ(ブナ科)'] }), ['ブナ']);
});

test('部位付きと通常の食草を一つの欄にまとめ、順序を維持し、自種・重複・空の欄を除く', () => {
  const groups = groupRelatedInsects(['フジの花蕾', 'フジ', 'クズ', 'エノキ', '未登録'], {
    フジの花蕾: ['自種', '種B', '種A'],
    フジ: ['種C', '種B'],
    クズ: ['種C'],
    エノキ: ['自種'],
  }, '自種');
  assert.deepEqual(Object.entries(groups), [['フジ', ['種B', '種A', '種C']], ['クズ', ['種C']]]);
});

test('同名の先頭の種を採用し、「類」の完全一致を優先してから写真の有無で分ける', () => {
  const items = ['種A', '種B', '種B類', '種A', '種C'].map((name, id) => ({ id, name }));
  const index = indexInsectsByName(items);
  const result = groupByPhoto(['種A', '種B類', '未登録', '種C類'], index, ({ id }) => id === 2 ? ['photo'] : []);
  assert.deepEqual(result.withPhoto, [{ name: '種B類', insect: items[2], candidates: ['photo'] }]);
  assert.deepEqual(result.withoutPhoto.map((r) => r.insect.id), [0, 4]);
});

test('旧形式の備考と詳細記録を二重に表示せず、発生時期と部位だけの記載を除く', () => {
  const insect = { hostPlants: ['ブナ（芽）'], hostPlantNotes: ['ブナの葉', '芽', '5月に出現', '葉を食べる、地域により異なる', '飼育記録'] };
  assert.deepEqual(getLegacyHostNotes(insect), ['葉を食べる、地域により異なる', '飼育記録']);
  const rows = [{ name: 'ブナ' }];
  assert.deepEqual(getLegacyHostNotes(insect, rows), []);
  assert.deepEqual(getLegacyHostNotes({ ...insect, hostPlantDetails: rows }), []);
  assert.deepEqual(getLegacyHostNotes({ ...insect, hostPlantsDetailed: rows }), []);
  assert.equal(getRemainingHostNote({ notes: '成虫発生時期:5月;飼育記録' }), '飼育記録');
  assert.equal(getRemainingHostNote({ id: 'catalog-2604', notes: 'フジの花' }), '');
});


test('関連昆虫の同名別種は食草記録でIDを特定し、複数該当と未解決を区別する', () => {
  const make = (id, name, hosts) => ({ id, name, hostPlantsDetailed: hosts.map(plant => ({ name: plant, lifeStage: '幼虫' })) });
  const insects = [make('first', '同名', ['別植物']), make('second', '同名', ['アシ', '共有']), make('third', '同名', ['共有']), make('unique', '通常種', ['ヨシ'])];
  const details = { ヨシ: { aliases: ['アシ'] }, 共有: { aliases: [] } };
  const groups = resolveRelatedInsectGroups({ ヨシ: ['同名', '通常種'], 共有: ['同名'], 未解決: ['同名'] }, insects, details);
  assert.deepEqual(groups.ヨシ.map(x => [x.insect?.id, x.disambiguated]), [['second', true], ['unique', false]]);
  assert.deepEqual(groups.共有.map(x => x.insect.id), ['second', 'third']);
  assert.deepEqual(groups.未解決, [{ name: '同名', insect: null, disambiguated: true }]);
  assert.deepEqual(resolveRelatedInsectGroups({ 共有: ['同名'] }, insects, details, 'second').共有.map(x => x.insect.id), ['third']);
  // Unresolved records stay as visible chips, never as a fabricated link.
  const cards = groupResolvedRelatedCards(groups.未解決, () => { throw new Error('unresolved has no image'); });
  assert.deepEqual(cards.withPhoto, []);
  assert.equal(cards.withoutPhoto[0].insect, null);
});
