import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../src/hooks/useResetPageOnCriteriaChange.js', import.meta.url), 'utf8')
  .replace(/^import .*;\n/gm, '')
  .replace('export default function', 'function');

// 描画のたびにエフェクトが走る形で、フックを動かす
const mountList = ({ currentPage }) => {
  const ref = {};
  const list = { navigationType: 'PUSH', pages: [], scrolls: 0 };
  const runHook = vm.runInNewContext(`${source}\nuseResetPageOnCriteriaChange;`, {
    useRef: (initial) => ('current' in ref ? ref : Object.assign(ref, { current: initial })),
    useEffect: (effect) => effect(),
    useNavigationType: () => list.navigationType,
    scrollToListTop: () => { list.scrolls += 1; },
  });
  list.render = (criteria) => runHook({ criteria, currentPage, setPage: (page) => list.pages.push(page) });
  return list;
};

test('条件を変えると、一覧の先頭を見せて1ページ目に戻す', () => {
  const list = mountList({ currentPage: 3 });
  list.render({ family: '' });
  list.render({ family: '' });
  assert.deepEqual([list.pages, list.scrolls], [[], 0]);
  list.render({ family: 'ヤガ科' });
  assert.deepEqual([list.pages, list.scrolls], [[1], 1]);
  list.render({ family: 'ヤガ科' });
  assert.deepEqual([list.pages, list.scrolls], [[1], 1]);
});

test('戻る・進むで条件が変わったときは、履歴から戻ったページ番号とスクロール位置をそのまま使う', () => {
  const list = mountList({ currentPage: 3 });
  list.render({ family: 'ヤガ科' });
  list.navigationType = 'POP';
  list.render({ family: '' });
  // その後の描画でも、戻った後の条件を基準にする
  list.navigationType = 'PUSH';
  list.render({ family: '' });
  assert.deepEqual([list.pages, list.scrolls], [[], 0]);
});

test('1ページ目で条件を変えたときは、ページ番号を書き換えない', () => {
  const list = mountList({ currentPage: 1 });
  list.render({ family: '' });
  list.render({ family: 'ヤガ科' });
  assert.deepEqual([list.pages, list.scrolls], [[], 1]);
});
