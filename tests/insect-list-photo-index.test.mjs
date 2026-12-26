// 昆虫一覧（src/components/MothList.jsx）を直接開き、写真の索引が後から届いたときの試験。
// 届いたときに一覧がURLを書き換えると、2ページ目以降のURLを開いた人は1ページ目へ戻され、
// 一覧が出てすぐ種を押した人は、種のページから一覧へ引き戻される。
// 一覧・URLの条件・写真の割り当ては本物を動かし、中に並べる部品だけを何も表示しないものに替える。
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

process.env.NODE_ENV = 'production';
const noop = () => {};
// React が枠の div を置くのに要る、最低限の document
const createNode = (tagName) => ({
  nodeType: 1, nodeName: tagName, tagName, style: {}, ownerDocument: document,
  addEventListener: noop, setAttribute: noop, removeAttribute: noop,
  appendChild: noop, insertBefore: noop, removeChild: noop,
});
const document = { nodeType: 9, addEventListener: noop, createElement: createNode };
globalThis.window = { HTMLIFrameElement: class {}, innerWidth: 390, addEventListener: noop, removeEventListener: noop };

const require = createRequire(import.meta.url);
const { createElement } = require('react');
const { createRoot } = require('react-dom/client');
const { Router } = require('react-router-dom');

const { outputFiles: [listCode] } = await esbuild.build({
  entryPoints: [fileURLToPath(new URL('../src/components/MothList.jsx', import.meta.url))],
  bundle: true, write: false, platform: 'node', format: 'cjs', jsx: 'automatic', logLevel: 'error',
  external: ['react', 'react-router-dom'],
  define: { 'import.meta.env': '{"BASE_URL":"/"}' },
  plugins: [{
    name: 'invisible-parts',
    setup(build) {
      // 画面に出ている間だけ showPart に載る。載っている順は、並んでいる順と同じ
      build.onResolve({ filter: /^\.\// }, ({ path, importer }) => (
        importer.endsWith('MothList.jsx') ? { path, namespace: 'part' } : undefined));
      build.onLoad({ filter: /.*/, namespace: 'part' }, ({ path }) => ({
        resolveDir: fileURLToPath(new URL('..', import.meta.url)),
        contents: `import { useEffect } from 'react';
          export default function Part(props) { useEffect(() => showPart('${path}', props)); return null; }
          export { Part as ListDisplayControls, Part as PresetFilterChips };
          export const LIST_GRID_CLASS = '';`,
      }));
    },
  }],
});

const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));
const until = async (condition, label) => {
  const deadline = Date.now() + 5000;
  while (!condition()) {
    if (Date.now() > deadline) assert.fail(`${label}（5秒待っても終わらない）`);
    await nextTask();
  }
};

// 30種のうち、名前が最後の2種だけに写真がある。スマホの幅では1ページに24種ずつ並ぶ
const INSECTS = Array.from({ length: 30 }, (_, i) => {
  const number = String(i + 1).padStart(2, '0');
  return { id: `species-${number}`, name: `虫${number}`, scientificName: `Aus bus${'abcdefghij'[i % 10]}${'xyz'[Math.floor(i / 10)]}`, type: 'moth' };
});
const PHOTOS = INSECTS.slice(-2).map(({ scientificName }) => scientificName.replace(' ', '_'));
const namesOf = (insects) => insects.map(({ name }) => name);
const PHOTOS_FIRST = [...namesOf(INSECTS.slice(-2)), ...namesOf(INSECTS.slice(0, -2))];
// トップで、全種のデータより先に届く最初のページ
const PREVIEW = {
  records: PHOTOS_FIRST.slice(0, 24).map((name) => INSECTS.find((insect) => insect.name === name)),
  total: INSECTS.length,
  groupCounts: { moth: INSECTS.length },
};

// URLを直接開く。写真の索引は photoIndexArrives を呼ぶまで届かない
function openList(search, props = {}) {
  const parts = new Set();
  const urlChanges = [];
  let photoIndexArrives;
  const photoIndex = new Promise((resolve) => {
    photoIndexArrives = () => resolve({
      ok: true, status: 200,
      json: async () => ({ names: PHOTOS, exts: Object.fromEntries(PHOTOS.map((name) => [name, '.jpg'])) }),
    });
  });
  window.location = { search, href: `https://example.com/${search}` };
  const showPart = (name, partProps) => {
    const part = { name, props: partProps };
    parts.add(part);
    return () => parts.delete(part);
  };
  // 読み込んだ索引は一覧のコードが覚えるため、開くたびにコードを読み直す
  const module = { exports: {} };
  new Function('module', 'require', 'fetch', 'document', 'showPart', listCode.text)(
    module, require, () => photoIndex, document, showPart);
  const navigator = {
    createHref: () => '',
    push: (to) => urlChanges.push(to.pathname + to.search),
    replace: (to) => urlChanges.push(to.pathname + to.search),
  };
  const root = createRoot(createNode('DIV'), { onUncaughtError: (error) => { throw error; } });
  const show = (listProps) => root.render(createElement(Router, { location: `/${search}`, navigator },
    createElement(module.exports.default, { moths: INSECTS, ...listProps })));
  show(props);

  const find = (name) => [...parts].filter((part) => part.name === name).map((part) => part.props);
  return {
    show,
    urlChanges,
    photoIndexArrives,
    close: () => root.unmount(),
    isWaiting: () => find('./ListSkeletonGrid').length > 0,
    page: () => find('./Pagination')[0]?.currentPage,
    cards: () => find('./MothListItem').map(({ moth }) => moth.name),
    hasPhotos: () => find('./MothListItem').some(({ imageFilename }) => PHOTOS.includes(imageFilename)),
  };
}

test('2ページ目のURLを開くと、写真の索引が後から届いても2ページ目のまま、写真あり優先の続きを出す', async () => {
  const list = openList('?ipage=2');
  await until(list.isWaiting, '索引を待つ骨組み');
  assert.equal(list.page(), 2);
  assert.deepEqual(list.cards(), [], '並びが決まる前にカードを出している');

  list.photoIndexArrives();
  await until(() => list.cards().length > 0, 'カードの表示');
  await nextTask();
  assert.deepEqual(list.urlChanges, [], '索引が届いただけでURLを書き換えている');
  assert.equal(list.page(), 2);
  assert.deepEqual(list.cards(), PHOTOS_FIRST.slice(24));
  list.close();
});

test('トップの先読みを出している間に写真の索引が届いても、URLを書き換えない', async () => {
  const list = openList('', { preview: PREVIEW });
  await until(() => list.cards().length > 0, '先読みのカード');
  assert.deepEqual(list.cards(), PHOTOS_FIRST.slice(0, 24));

  list.photoIndexArrives();
  await until(list.hasPhotos, '写真が決まった一覧');
  await nextTask();
  assert.deepEqual(list.urlChanges, [], '押した種のページから、一覧へ引き戻される');
  assert.deepEqual(list.cards(), PHOTOS_FIRST.slice(0, 24));
  list.close();
});

test('全種が届く前に2ページ目へ進むと、揃うまで骨組みを出し、届いた分だけで並べた別の種は出さない', async () => {
  const list = openList('?ipage=2', { preview: PREVIEW, moths: INSECTS.slice(0, 26), dataComplete: false });
  list.photoIndexArrives();
  for (let i = 0; i < 20; i += 1) await nextTask();
  assert.deepEqual(list.cards(), []);
  assert.equal(list.isWaiting(), true);
  assert.equal(list.page(), 2);

  list.show({ preview: PREVIEW, dataComplete: true });
  await until(() => list.cards().length > 0, '全種が揃った2ページ目');
  assert.deepEqual(list.cards(), PHOTOS_FIRST.slice(24));
  assert.deepEqual(list.urlChanges, []);
  list.close();
});
