import assert from 'node:assert/strict';
import test from 'node:test';

import {
  isDuplicateNavigationClick,
  isPrimaryNavigationClick,
  shouldUseDocumentNavigation,
} from '../src/utils/documentNavigation.js';

const ORIGIN = 'https://orau98.github.io';

const at = (t, path) => {
  const previousWindow = globalThis.window;
  globalThis.window = { location: new URL(path, ORIGIN) };
  t.after(() => {
    globalThis.window = previousWindow;
  });
};
const link = (path, { target = '', download = false } = {}) => ({
  href: new URL(path, ORIGIN).href,
  target,
  hasAttribute: (name) => name === 'download' && download,
});

test('表示中のURLと同じリンクだけを、二重の移動として扱う', (t) => {
  at(t, '/moth/アゲハ/?tab=plants#food-web');
  const same = '/moth/アゲハ/?tab=plants#food-web';
  assert.equal(isDuplicateNavigationClick(link(same)), true);
  assert.equal(isDuplicateNavigationClick(link(same, { target: '_self' })), true);

  assert.equal(isDuplicateNavigationClick(link('/moth/アゲハ/?tab=plants#host-plants')), false);
  assert.equal(isDuplicateNavigationClick(link('/moth/アゲハ/#food-web')), false);
  assert.equal(isDuplicateNavigationClick(link('/moth/オオミズアオ/?tab=plants#food-web')), false);
  assert.equal(isDuplicateNavigationClick(link(same, { target: '_blank' })), false);
  assert.equal(isDuplicateNavigationClick(link(same, { download: true })), false);
  assert.equal(isDuplicateNavigationClick(link(`https://example.org${same}`)), false);
});

test('静的HTMLへのリンクだけを、ページごと開く', (t) => {
  at(t, '/sitemap.html');
  for (const path of ['/meta/plant/コナラ.html', '/en/meta/moth/species-1.html', '/sitemap/moths.html', '/sitemap.html?from=footer']) {
    assert.equal(shouldUseDocumentNavigation(link(path)), true, path);
  }
  for (const path of ['/', '/plant/コナラ/', '/en/moth/', '/metadata', 'https://example.org/meta/plant/コナラ.html']) {
    assert.equal(shouldUseDocumentNavigation(link(path)), false, path);
  }
  assert.equal(shouldUseDocumentNavigation(link('/sitemap.html')), false, '表示中のページ自身');
  assert.equal(shouldUseDocumentNavigation(link('/meta/plant/コナラ.html', { target: '_blank' })), false);
  assert.equal(shouldUseDocumentNavigation(link('/meta/plant/コナラ.html', { download: true })), false);
});

test('行き先を読めないリンクは、どちらの扱いにもしない', (t) => {
  at(t, '/');
  for (const anchor of [null, { href: '' }, { ...link('/'), href: 'http://[' }]) {
    assert.equal(isDuplicateNavigationClick(anchor), false);
    assert.equal(shouldUseDocumentNavigation(anchor), false);
  }
});

test('修飾キー付き・左ボタン以外・処理済みのクリックは対象にしない', () => {
  const click = { button: 0, defaultPrevented: false, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
  assert.equal(isPrimaryNavigationClick(click), true);
  for (const change of [{ button: 1 }, { defaultPrevented: true }, { metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }]) {
    assert.equal(isPrimaryNavigationClick({ ...click, ...change }), false, JSON.stringify(change));
  }
});
