import test from 'node:test';
import assert from 'node:assert/strict';
import { buildInsectRecords, findSharedJapaneseNames } from '../scripts/lib/meta/ja/insectRecords.mjs';

const insect = (insect_id, japanese_name, scientific_name, fields = {}) => ({
  insect_id, japanese_name, scientific_name, family_jp: 'ヤガ科', family: 'Noctuidae', ...fields,
});
const host = (insect_id, plant_name, fields = {}) => ({ insect_id, plant_name, ...fields });
const build = (rows) => buildInsectRecords({ insectsData: [], hostplantsData: [], generalNotesData: [], ...rows });

test('年号だけの和名は使わず学名を見出しにし、名前もIDも無い行ではページを作らない', () => {
  const { insects } = build({
    insectsData: [
      insect('species-1', 'テストガ', 'Testa alpha (Linnaeus, 1758)'),
      insect('species-2', '1758)', 'Testa beta (Hufnagel, 1766)'),
      insect('species-3', '不明', '不明'),
      insect('species-4', '', ''),
      insect('species-', '欠番', 'Nulla nulla'),
      insect('', 'ID無し', 'Nulla nulla'),
    ],
  });
  assert.deepEqual(insects.map(({ id, name, type }) => [id, name, type]), [
    ['species-1', 'テストガ', 'moth'],
    ['species-2', 'Testa beta', 'moth'],
  ]);
});

test('科名の有無が違う同じ植物は、1つのページにまとめて科名を残す', () => {
  const { insects, hostPlantsMap, plantFamilyByKey } = build({
    insectsData: [insect('species-1', 'テストガ', 'Testa alpha'), insect('species-2', 'テストキリガ', 'Testa beta')],
    hostplantsData: [
      host('species-1', 'サクラ'),
      host('species-2', 'サクラ', { plant_family: 'バラ科' }),
      host('species-2', 'スミレ', { plant_family: 'スミレ科', observation_type: '訪花', life_stage: '成虫', plant_part: '花' }),
      host('species-9', 'クヌギ', { plant_family: 'ブナ科' }),
    ],
  });
  assert.deepEqual([...hostPlantsMap].map(([key, users]) => [key, users.map(({ id }) => id)]), [
    ['サクラ', ['species-1', 'species-2']],
    ['スミレ', ['species-2']],
  ]);
  assert.deepEqual([...plantFamilyByKey], [['サクラ', 'バラ科'], ['スミレ', 'スミレ科']]);
  assert.equal(insects[0].hostPlants, 'サクラ');
  assert.equal(insects[1].hostPlants, 'サクラ(バラ科); スミレ(スミレ科)');
});

test('出現時期は同じIDの備考からだけ取り、同じ和名の別種には流用しない', () => {
  const { insects } = build({
    insectsData: [insect('species-1', 'テストガ', 'Testa alpha'), insect('species-2', 'テストガ', 'Testa beta')],
    generalNotesData: [
      { insect_id: 'species-1', note_type: '出現時期', content: '6月から8月' },
      { insect_id: 'species-2', note_type: '生態情報', content: '山地に生息する。' },
    ],
  });
  assert.deepEqual(insects.map(({ emergenceTime }) => emergenceTime), ['6月から8月', '']);
  assert.deepEqual([...findSharedJapaneseNames(insects)], ['テストガ']);
  assert.deepEqual([...findSharedJapaneseNames(insects.slice(1))], []);
});

test('種類の書かれていない備考は、月や季節の言葉があれば出現時期として扱う', () => {
  const { insects } = build({
    insectsData: [insect('species-1', 'テストガ', 'Testa alpha'), insect('species-2', 'テストキリガ', 'Testa beta')],
    generalNotesData: [
      { insect_id: 'species-1', note_type: '', content: '6月から8月' },
      { insect_id: 'species-2', note_type: '', content: '山地に生息する。' },
    ],
  });
  assert.deepEqual(insects.map(({ emergenceTime }) => emergenceTime), ['6月から8月', '']);
});

test('別名は3つの欄から集め、「／」でも区切って重複を除く。和名の括弧はそのまま残す', () => {
  const { insects } = build({
    insectsData: [insect('species-1', 'テストガ (ベツノガ)', 'Testa alpha', {
      old_japanese_name: 'ムカシノガ', alternative_name: 'カリノガ／ムカシノガ', other_names: 'ヨソノガ, カリノガ',
    })],
  });
  assert.equal(insects[0].name, 'テストガ (ベツノガ)');
  assert.equal(insects[0].alternativeNames, 'ムカシノガ、カリノガ、ヨソノガ');
});
