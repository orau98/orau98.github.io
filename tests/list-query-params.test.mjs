import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

import { INSECT_FILTER_QUERY_KEYS, PLANT_FILTER_QUERY_KEYS } from '../src/utils/explorerQueryParams.js';
import { PER_PAGE_OPTIONS } from '../src/utils/pagination.js';
import { INSECT_SECTION_CONFIGS } from '../src/utils/siteTaxonomy.js';

// 一覧のURLの条件を読み書きするフックを、画面なしで動かす。
// history は更新のたびに「push か replace か」と、更新後のクエリを記録する
const openList = (hookName, query) => {
  const source = fs.readFileSync(new URL(`../src/hooks/${hookName}.js`, import.meta.url), 'utf8')
    .replace(/^import .*;\n/gm, '')
    .replace('export default function', 'function');
  let params = new URLSearchParams(query);
  const history = [];
  const runHook = vm.runInNewContext(`${source}\n${hookName};`, {
    INSECT_FILTER_QUERY_KEYS,
    INSECT_SECTION_CONFIGS,
    PER_PAGE_OPTIONS,
    PLANT_FILTER_QUERY_KEYS,
    useCallback: (callback) => callback,
    useMemo: (compute) => compute(),
    useSearchParamsUpdater: () => [params, (mutate, { push = false } = {}) => {
      params = new URLSearchParams(params);
      mutate(params);
      history.push([push ? 'push' : 'replace', params.toString()]);
    }],
  });
  return { history, read: () => runHook() };
};

const INSECT_FILTERS = 'ihost=has&ifamily=a&igenus=b&iseason=spring&iphoto=has';
const PLANT_FILTERS = 'pfamily=a&porder=b&pvisit=flower&phost=has&pphoto=has&pall=1';

test('月と季節は同時に指定できず、後から選んだ方だけが残る', () => {
  const list = openList('useInsectListParams', 'imonth=6&ipage=3');
  list.read().setISeasonFilter('summer');
  list.read().setIEmergenceFilter('7');
  assert.deepEqual(list.history, [['push', 'iseason=summer'], ['push', 'imonth=7']]);
});

test('フィルター解除では検索語・昆虫グループ・並べ替えを残し、すべてリセットでは並べ替えだけを残す', () => {
  const query = `q=x&igroup=moth&isort=name&classification=c&ipage=2&${INSECT_FILTERS}`;
  const cleared = openList('useInsectListParams', query);
  cleared.read().clearFilters();
  assert.deepEqual(cleared.history, [['push', 'q=x&igroup=moth&isort=name']]);
  const reset = openList('useInsectListParams', query);
  reset.read().resetAll();
  assert.deepEqual(reset.history, [['push', 'isort=name']]);
});

test('植物一覧のフィルター解除とすべてリセットは、説明だけの植物の表示も元に戻す', () => {
  const query = `q=x&psort=name&ppage=2&${PLANT_FILTERS}`;
  const cleared = openList('usePlantListParams', query);
  cleared.read().clearFilters();
  assert.deepEqual(cleared.history, [['push', 'q=x&psort=name']]);
  const reset = openList('usePlantListParams', query);
  reset.read().resetAll();
  assert.deepEqual(reset.history, [['push', 'psort=name']]);
});

test('条件の変更は履歴に積み、表示の形とページの自動リセットは積まない', () => {
  for (const [hookName, page, change, show, goTo] of [
    ['useInsectListParams', 'ipage', 'setIPhotoFilter', 'setIViewMode', 'setIPage'],
    ['usePlantListParams', 'ppage', 'setPPhotoFilter', 'setPViewMode', 'setPPage'],
  ]) {
    const list = openList(hookName, `${page}=4`);
    list.read()[show]('compact');
    list.read()[goTo](1);
    list.read()[goTo](2, { push: true });
    list.read()[change]('has');
    assert.deepEqual(list.history.map(([how]) => how), ['replace', 'replace', 'push', 'push'], hookName);
    assert.equal(new URLSearchParams(list.history[0][1]).get(page), '4');
    assert.equal(new URLSearchParams(list.history.at(-1)[1]).get(page), null);
  }
});

test('URLに知らない値が入っているときは、既定の表示に戻す', () => {
  const insects = openList('useInsectListParams',
    'ipage=-1&ihost=x&iseason=x&iphoto=x&igroup=x&iview=x&isort=x&iper=7').read();
  assert.deepEqual(
    [insects.currentPage, insects.hostFilter, insects.seasonFilter, insects.photoFilter, insects.groupFilter,
      insects.viewMode, insects.sortMode, insects.requestedItemsPerPage],
    [1, 'all', '', 'all', '', 'cards', 'image', null],
  );
  const plants = openList('usePlantListParams', 'ppage=x&phost=x&pphoto=x&pall=x&pview=x&psort=x&pper=7').read();
  assert.deepEqual(
    [plants.currentPage, plants.hostOnlyFilter, plants.photoFilter, plants.showAllPlants,
      plants.viewMode, plants.sortMode, plants.requestedItemsPerPage],
    [1, false, 'all', false, 'cards', 'image', null],
  );
});
