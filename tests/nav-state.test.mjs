import assert from 'node:assert/strict';
import test from 'node:test';

import {
  buildExplorerDetailContext,
  buildExplorerListPath,
  getBackTarget,
  isBackToPreviousPage,
  makeDetailLinkState,
  makeLocaleSwitchState,
  readHistoryView,
  saveHistoryView,
} from '../src/utils/navState.js';

test('suggestion return path preserves filters and the current typed query', () => {
  const returnPath = buildExplorerListPath({
    pathname: '/en/',
    searchParams: 'tab=insects&classification=Lepidoptera&page=3&q=old',
    activeTab: 'plants',
    searchTerm: 'Quercus serrata',
  });
  const url = new URL(returnPath, 'https://example.test');

  assert.equal(url.pathname, '/en/');
  assert.equal(url.searchParams.get('tab'), 'plants');
  assert.equal(url.searchParams.get('q'), 'Quercus serrata');
  assert.equal(url.searchParams.get('classification'), 'Lepidoptera');
  assert.equal(url.searchParams.get('page'), '3');
});

test('empty suggestion query is removed from the restored list URL', () => {
  assert.equal(
    buildExplorerListPath({
      pathname: '/',
      searchParams: 'tab=plants&q=old',
      activeTab: 'insects',
      searchTerm: '',
    }),
    '/?tab=insects',
  );
});

test('suggestion detail context restores the same list for browser and in-page back actions', () => {
  const context = buildExplorerDetailContext({
    pathname: '/',
    searchParams: 'tab=insects&image=with-photo',
    activeTab: 'insects',
    searchTerm: 'アオアツバ',
    targetPath: '/moth/species-5155',
    scrollY: 742,
    timestamp: 123456,
  });

  assert.equal(context.returnPath, '/?tab=insects&image=with-photo&q=%E3%82%A2%E3%82%AA%E3%82%A2%E3%83%84%E3%83%90');
  assert.deepEqual(context.navigationState, {
    from: context.returnPath,
    fromList: context.returnPath,
  });
  assert.deepEqual(context.scrollRestore, {
    y: 742,
    tab: 'insects',
    from: context.returnPath,
    to: '/moth/species-5155',
    ts: 123456,
  });
});

test('一覧を経ずに別の詳細から来たときだけ前のページへ戻し、一覧から来たときは検索条件付きの一覧へ戻す', () => {
  const insect = { pathname: '/moth/オオミズアオ/' };
  const plantFromInsect = { pathname: '/plant/ハンノキ/', state: makeDetailLinkState(insect) };
  assert.equal(getBackTarget(insect, '/?tab=insects'), '/?tab=insects');
  assert.equal(isBackToPreviousPage(insect), false);
  assert.equal(getBackTarget(plantFromInsect, '/?tab=plants'), '/moth/オオミズアオ/');
  assert.equal(isBackToPreviousPage(plantFromInsect), true);

  const list = { pathname: '/', search: '?tab=insects&q=ヤママユガ科' };
  const insectFromList = { ...insect, state: makeDetailLinkState(list, { setFromList: true }) };
  const plantAfterList = { pathname: '/plant/ハンノキ/', state: makeDetailLinkState(insectFromList) };
  for (const location of [insectFromList, plantAfterList]) {
    assert.equal(getBackTarget(location, '/'), '/?tab=insects&q=ヤママユガ科');
    assert.equal(isBackToPreviousPage(location), false);
  }
});

test('ページ内の表示状態は、URLと戻り先の情報を変えずに今の履歴へ残す', (t) => {
  const history = {
    state: { idx: 3, key: 'k', usr: { from: '/', fromList: '/?q=ガ' } },
    replaceState(state, _title, url) { this.state = state; this.url = url; },
  };
  globalThis.window = { history };
  t.after(() => { delete globalThis.window; });

  saveHistoryView('hostInsectFilters', { month: 6 });
  assert.deepEqual(history.state, {
    idx: 3, key: 'k', usr: { from: '/', fromList: '/?q=ガ', hostInsectFilters: { month: 6 } },
  });
  assert.equal(history.url, undefined);
  assert.deepEqual(readHistoryView('hostInsectFilters'), { month: 6 });

  // ページ内リンク（#related-insects など）の直後は state が null になる
  history.state = null;
  assert.equal(readHistoryView('hostInsectFilters'), undefined);
  saveHistoryView('showAllHostInsectCards', true);
  assert.deepEqual(history.state, { idx: null, usr: { showAllHostInsectCards: true } });
});


test('language switch keeps the list search and filters in the new locale', () => {
  const fromList = '/?tab=insects&q=%E3%82%A2%E3%82%AA%E3%82%B9%E3%82%B8&igroup=butterfly&page=3';
  const before = { pathname:'/butterfly/example/', state:{ from:fromList, fromList } };
  const english = makeLocaleSwitchState(before, 'en');
  assert.deepEqual(english, {
    from: '/en?tab=insects&q=%E3%82%A2%E3%82%AA%E3%82%B9%E3%82%B8&igroup=butterfly&page=3',
    fromList: '/en?tab=insects&q=%E3%82%A2%E3%82%AA%E3%82%B9%E3%82%B8&igroup=butterfly&page=3',
  });
  assert.equal(getBackTarget({state:english}, '/en?tab=insects'), english.fromList);
  assert.equal(isBackToPreviousPage({state:english}), false);
  assert.deepEqual(makeLocaleSwitchState({state:english}, 'ja'), before.state);
  assert.equal(before.state.fromList,fromList);
});

test('language switch preserves original list context across detail links but keeps direct/previous behavior intact', () => {
  const before={state:{from:'/plant/クヌギ/#profile',fromList:'/?tab=plants&q=クヌギ&pgroup=trees'}};
  assert.deepEqual(makeLocaleSwitchState(before,'en'),{from:'/en/plant/クヌギ#profile',fromList:'/en?tab=plants&q=クヌギ&pgroup=trees'});
  assert.equal(makeLocaleSwitchState({state:{from:'/plant/クヌギ/'}},'en'),undefined);
  assert.equal(makeLocaleSwitchState({state:null},'en'),undefined);
  assert.equal(makeLocaleSwitchState({state:{fromList:'https://example.test/'}},'en'),undefined);
  assert.equal(makeLocaleSwitchState({state:{fromList:'//example.test/'}},'en'),undefined);
});
