import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlantPageSeoText } from '../src/utils/plantPageSeoText.js';

const plant = { isEnglish: false, isTaxonPage: false, name: 'クヌギ', primaryName: 'クヌギ', japaneseReference: '', familyLabel: 'ブナ科', memberCount: 0, hasProfile: false, hasFloraRecords: false, hasCollectionRecords: false };
const textOf = (fields) => Object.values(buildPlantPageSeoText({ ...plant, ...fields }));

test('植物のページは、解説・植物相調査・採集などの記録・食草の順に、載せている内容で文言を決める', () => {
  const collection = { hasCollectionRecords: true };
  const flora = { ...collection, hasFloraRecords: true };
  assert.deepEqual(textOf({ ...flora, hasProfile: true }), [
    'クヌギ - 植物プロフィールと関連昆虫 | 昆虫植物図鑑',
    'クヌギの形態・分布・類似種との見分け方（ブナ科）と、当サイトに登録済みの関連昆虫・写真を掲載。',
  ]);
  assert.deepEqual(textOf(flora), [
    'クヌギ - 植物相調査の記録 | 昆虫植物図鑑',
    'クヌギの植物相調査の記録。調査地・採集日または調査年と出典を掲載しています。',
  ]);
  assert.deepEqual(textOf(collection), [
    'クヌギ - 植物の詳細と関連昆虫 | 昆虫植物図鑑',
    'クヌギに関わる昆虫情報（ブナ科）。食草・訪花・摂食未確認の記録を区別して掲載。',
  ]);
  assert.deepEqual(textOf({ familyLabel: '' }), [
    'クヌギ - 食草植物の詳細 | 昆虫植物図鑑',
    'クヌギを食草とする昆虫情報（植物）。関連する昆虫の一覧や写真ギャラリーを掲載。',
  ]);
});

test('科・目・属のページは植物の一覧として書き、構成員が分かれば件数を添える', () => {
  const taxon = { isTaxonPage: true, name: 'ブナ科', hasProfile: true };
  assert.deepEqual(textOf({ ...taxon, memberCount: 12 }), ['ブナ科の植物一覧 | 昆虫植物図鑑', 'ブナ科に属する植物（12種）の一覧と、各植物を利用する昆虫情報。']);
  assert.equal(textOf(taxon)[1], 'ブナ科に属する植物の一覧と、各植物を利用する昆虫情報。');
});

test('英語のページは学名で書き、和名は参考として添える', () => {
  const english = { isEnglish: true, primaryName: 'Quercus acutissima', japaneseReference: 'Japanese name: クヌギ' };
  assert.deepEqual(textOf({ ...english, hasProfile: true }), [
    'Quercus acutissima | Plant profile from Japan',
    'Quercus acutissima. Japanese name: クヌギ Review the related insects, photos, and network links for this plant.',
  ]);
  assert.deepEqual(textOf({ ...english, isTaxonPage: true, primaryName: 'Fagaceae' }), [
    'Fagaceae plant index | Insects and Host Plants of Japan',
    'Fagaceae. Browse plants in this group and the insects linked to them.',
  ]);
});
