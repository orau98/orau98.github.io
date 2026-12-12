import assert from 'node:assert/strict';
import test from 'node:test';
import { getInsectDetailRoute, resolveInsectDetail } from '../src/utils/insectDetailRoute.js';
import { INSECT_SECTION_CONFIGS } from '../src/utils/siteTaxonomy.js';

test('7分類群でルーターの設定から該当するパラメータだけを読み取る', () => {
  for (const { type, detailParam } of INSECT_SECTION_CONFIGS) {
    assert.deepEqual(getInsectDetailRoute({ [detailParam]: '種名', plantName: '植物名' }), {
      routeType: type, rawRouteParam: '種名',
    });
  }
  assert.deepEqual(getInsectDetailRoute({ plantName: '植物名' }), { routeType: '', rawRouteParam: '' });
});

test('古い図鑑IDと性別付きIDから検索し、同じ接尾辞の正式IDがあれば優先する', () => {
  const items = ['species-4601', 'species-6115', 'species-6131', 'species-6131m'].map((id) => ({ id, type: 'moth' }));
  for (const [slug, index] of [['catalog-3123', 0], ['catalog-3586', 1], ['species-6131f', 2], ['species-6131m', 3]]) {
    const result = resolveInsectDetail(items, slug, 'moth');
    assert.equal(result.insect, items[index]);
    assert.equal(result.resolvedInsectId, items[index].id);
  }
  assert.deepEqual(resolveInsectDetail([], 'catalog-3123', 'moth'), { insect: null, resolvedInsectId: 'species-4601' });
});

test('和名が同じ場合はURLの分類群と固有名を優先し、IDなら旧分類からも参照できる', () => {
  const moth = { id: 'species-0010', name: '同名種', type: 'moth' };
  const butterfly = { id: 'species-0020', name: '同名種', type: 'butterfly' };
  const unique = { id: 'species-0030', name: '別の種', type: 'butterfly', routeName: '同名種' };
  assert.equal(resolveInsectDetail([moth, butterfly], '同名種', 'butterfly').insect, butterfly);
  assert.equal(resolveInsectDetail([moth, butterfly, unique], '同名種', 'butterfly').insect, unique);
  assert.equal(resolveInsectDetail([moth, butterfly], moth.id, 'butterfly').insect, moth);
});

test('日本語の別名、括弧付き旧名、著者名を省いた学名、二重エンコードを扱う', () => {
  const insect = { id: 'species-0001', name: 'アゲハ', type: 'butterfly',
    scientificName: 'Papilio xuthus Linnaeus, 1767', alternativeNames: '別名， ナミアゲハ' };
  for (const slug of ['ナミアゲハ', 'アゲハ（ナミアゲハ）', 'Papilio%20xuthus', encodeURIComponent(encodeURIComponent('アゲハ'))]) {
    assert.equal(resolveInsectDetail([insect], slug, 'butterfly').insect, insect);
  }
  assert.equal(resolveInsectDetail([insect], '未収録種', 'butterfly').insect, null);
});
