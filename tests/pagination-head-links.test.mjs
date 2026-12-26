import test from 'node:test';
import assert from 'node:assert/strict';
import { updatePrevNextLinks } from '../src/utils/paginationHeadLinks.js';

// 前の画面の link 要素が残っている head から始め、更新後に残る rel → URL を返す
const linksAfterUpdate = (href, options) => {
  let links = [{ rel: 'prev', href: 'old' }, { rel: 'next', href: 'old' }];
  globalThis.window = { location: { href } };
  globalThis.document = {
    querySelectorAll: () => links.map((link) => ({ remove: () => { links = links.filter((other) => other !== link); } })),
    createElement: () => ({}),
    head: { appendChild: (link) => links.push(link) },
  };
  try {
    updatePrevNextLinks(options);
    return Object.fromEntries(links.map((link) => [link.rel, link.href]));
  } finally {
    delete globalThis.window;
    delete globalThis.document;
  }
};

test('前後のページのURLは、ほかの条件を残してページ番号だけを変える', () => {
  assert.deepEqual(
    linksAfterUpdate('https://example.test/?iphoto=has&ipage=3', { pageParam: 'ipage', activePage: 3, totalPages: 5 }),
    { prev: 'https://example.test/?iphoto=has&ipage=2', next: 'https://example.test/?iphoto=has&ipage=4' },
  );
});

test('1ページ目のURLにはページ番号を付けない', () => {
  assert.deepEqual(
    linksAfterUpdate('https://example.test/?ppage=2', { pageParam: 'ppage', activePage: 2, totalPages: 2 }),
    { prev: 'https://example.test/' },
  );
});

test('前後のページがなければ、前の画面の分を消すだけにする', () => {
  assert.deepEqual(
    linksAfterUpdate('https://example.test/', { pageParam: 'ipage', activePage: 1, totalPages: 1 }),
    {},
  );
});
