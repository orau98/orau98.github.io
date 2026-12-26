import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { pathToFileURL } from 'node:url';
import react from '@vitejs/plugin-react';
import { build } from 'vite';
import { hasFoodWebPlants } from '../src/utils/foodWebRelations.js';
import { EMPTY_INSECT_FILTERS, buildPlantInsectEntries } from '../src/utils/plantInsectFilters.js';

let directory;
let parts;
before(async () => {
  directory = fs.mkdtempSync(path.resolve('node_modules/.detail-parts-'));
  await build({
    configFile: false, plugins: [react()], publicDir: false, logLevel: 'error',
    resolve: { dedupe: ['react', 'react-dom', 'react-router', 'react-router-dom'] },
    ssr: { noExternal: ['react-router', 'react-router-dom'] },
    build: { ssr: 'tests/helpers/renderDetailParts.jsx', outDir: directory,
      rollupOptions: { output: { entryFileNames: 'render.mjs' } } },
  });
  parts = await import(pathToFileURL(path.join(directory, 'render.mjs')));
});
after(() => fs.rmSync(directory, { recursive: true, force: true }));

const textOf = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

test('詳細ページの戻るリンクは、行き先に合った文言を日英とも表示する', () => {
  const render = (state, isEnglish = false) => {
    const html = parts.renderBackLink({ pathname: '/plant/ハンノキ/', state }, { fallback: '/?tab=plants', isEnglish });
    return [decodeURI(html.match(/href="([^"]*)"/)[1]), textOf(html)];
  };
  assert.deepEqual(render(null), ['/?tab=plants', '一覧へ 一覧に戻る']);
  assert.deepEqual(render({ from: '/moth/オオミズアオ/' }), ['/moth/オオミズアオ/', '前のページへ 前のページに戻る']);
  assert.deepEqual(render({ from: '/moth/オオミズアオ/', fromList: '/?q=ガ' }), ['/?q=ガ', '一覧へ 一覧に戻る']);
  assert.deepEqual(render({ from: '/en/moth/x/' }, true), ['/en/moth/x/', 'Back Previous page']);
});

test('同じ文献でも食草ごとに出典を示し、頁・備考の有無でボタンの種類を変えない', () => {
  const book = '日本産蛾類標準図鑑1';
  const record = (name, overrides) => ({ name, observationType: '文献', reference: book, ...overrides });
  const render = (records, locale = 'ja') => {
    const html = parts.renderHostPlants({ hostPlantsDetailed: records, locale });
    return { text: textOf(html), toggles: [...html.matchAll(/<button[^>]*aria-label="([^"]*)"/g)].map((match) => match[1]) };
  };

  const shared = render([
    record('ハンノキ'), record('ブナ科'),
    record('クスノキ', { notes: '該当頁 28' }), record('コナラ', { notes: '栽培' }),
  ]);
  assert.doesNotMatch(shared.text, /件共通|記録の詳細/);
  assert.deepEqual(shared.toggles.sort(), [
    'ハンノキの出典 1件', 'ブナ科の出典 1件', 'クスノキの出典 1件', 'コナラの出典 1件',
  ].sort());
  const en = render([record('ハンノキ'), record('コナラ', { notes: '該当頁 28' })], 'en');
  assert.doesNotMatch(en.text, /Source \(all|Record details/);
  assert.deepEqual(en.toggles.sort(), ['コナラ: Sources (1)', 'ハンノキ: Sources (1)']);

  // 別の文献・出典のない記録が混ざるとき、1件だけのときは、これまでどおり行ごとに示す
  for (const [records, toggles] of [
    [[record('ハンノキ'), record('コナラ', { reference: '日本産蝶類標準図鑑' })], ['コナラの出典 1件', 'ハンノキの出典 1件']],
    [[record('ハンノキ'), record('コナラ', { reference: `${book}; 日本産蝶類標準図鑑` })], ['コナラの出典 2件', 'ハンノキの出典 1件']],
    [[record('ハンノキ'), record('コナラ', { reference: '' })], ['ハンノキの出典 1件']],
    [[record('ハンノキ'), record('コナラ'), record('コナラ', { reference: '' })], ['コナラの出典 1件', 'ハンノキの出典 1件']],
    [[record('ハンノキ')], ['ハンノキの出典 1件']],
  ]) {
    const result = render(records);
    assert.doesNotMatch(result.text, /件共通/);
    assert.deepEqual(result.toggles.sort(), toggles);
  }
});

test('科・出現月・写真の絞り込みは種数の多い植物だけに出し、該当数・0種・読み込み中を区別する', () => {
  const insects = (count) => Array.from({ length: count }, (_, index) => ({
    id: `m${index}`, name: `蛾${index}`, type: 'moth', emergenceTime: index % 2 ? '6月' : '',
    classification: { familyJapanese: 'ヤガ科', family: 'Noctuidae' }, _detail: false,
  }));
  const render = (count, filters, props) => textOf(parts.renderFilterBar({
    entries: buildPlantInsectEntries({ withoutPhoto: insects(count) }), filters: { ...EMPTY_INSECT_FILTERS, ...filters }, ...props,
  }));
  assert.equal(render(19, {}, { matchedCount: 19 }), '');
  assert.equal(render(20, {}, { matchedCount: 20 }), '科・出現月・写真で絞る');
  assert.match(render(20, { month: 6 }, { matchedCount: 10 }),
    /ヤガ科（10）.*20種中10種が該当 出現月の記録がない10種は含みません。 絞り込みをリセット$/);
  const unavailable = render(20, {}, { matchedCount: 20, photosUnavailable: true });
  assert.match(unavailable, /写真情報を取得できない/);
  assert.doesNotMatch(unavailable, /条件に合う昆虫はいません/);
  const photo = { photo: true };
  assert.match(render(20, photo, { matchedCount: 0 }), /20種の中に条件に合う昆虫はいません。 絞り込みをリセット$/);
  assert.match(render(20, photo, { matchedCount: 0, photosPending: true }), /データを読み込み中です… 絞り込みをリセット$/);
  assert.match(render(20, photo, { matchedCount: 0, isPending: true, isEnglish: true }), /Loading data… Reset filters$/);
});

test('「すべて」の種数は、見出しと同じあいだは繰り返さず、絞り込みで変わったときに出す', () => {
  const insects = Array.from({ length: 20 }, (_, index) => ({
    id: `i${index}`, name: `虫${index}`, type: index < 12 ? 'moth' : 'butterfly', emergenceTime: index % 2 ? '6月' : '',
    classification: { familyJapanese: index < 12 ? 'ヤガ科' : 'シジミチョウ科' }, _detail: false,
  }));
  const chips = (filters, isEnglish = false) => [...parts.renderFilterBar({
    entries: buildPlantInsectEntries({ withoutPhoto: insects }), filters: { ...EMPTY_INSECT_FILTERS, ...filters }, matchedCount: 20, isEnglish,
  }).matchAll(/<button[^>]*aria-pressed="[^"]*"[^>]*>([\s\S]*?)<\/button>/g)].map((match) => textOf(match[1])).slice(0, 3);
  assert.deepEqual(chips({}), ['すべて', '蛾 12', '蝶 8']);
  assert.deepEqual(chips({}, true), ['All', 'Moth 12', 'Butterfly 8']);
  assert.deepEqual(chips({ group: 'moth' })[0], 'すべて');
  assert.deepEqual(chips({ month: 6 }), ['すべて 10', '蛾 6', '蝶 4']);
});

test('食草だけの種は欄の見出し1つにまとめ、訪花・採集の記録があるときは区別を残す', () => {
  const host = { name: 'ハンノキ', observationType: '文献', plantPart: '葉', lifeStage: '幼虫', reference: '図鑑' };
  const flower = { name: 'ウツギ', observationType: '訪花', plantPart: '花', lifeStage: '成虫', reference: '図鑑' };
  const collected = { name: 'アマシバ', observationType: '採集植物', reference: '図鑑' };
  const render = (records, locale = 'ja') => {
    const html = parts.renderHostPlantCard({ hostPlantsDetailed: records, locale });
    const headingId = html.match(/<h2><span id="([^"]*)"/)[1];
    return {
      heading: html.match(/<h2><span[^>]*>([^<]*)/)[1],
      count: html.match(/<b>([^<]*)<\/b>/)[1],
      inner: [...html.matchAll(/<h3[^>]*>([^<]*)<\/h3>/g)].map((match) => match[1]),
      isLabelled: html.includes(`data-plant-relation="host" aria-labelledby="${headingId}"`),
      text: textOf(html),
    };
  };
  const check = (records, expected, locale) => {
    const { text, ...actual } = render(records, locale);
    assert.deepEqual(actual, expected, text);
  };
  check([host], { heading: 'HOST', count: '1件', inner: [], isLabelled: true });
  check([host], { heading: 'HOST', count: '1 plants', inner: [], isLabelled: true }, 'en');
  check([host, flower], { heading: 'HOST / FLOWER', count: '', inner: ['食草・食樹', '成虫の訪花'], isLabelled: false });
  check([flower], { heading: 'HOST / FLOWER', count: '', inner: ['成虫の訪花'], isLabelled: false });
  check([{ ...flower, lifeStage: '' }], { heading: 'HOST / FLOWER', count: '', inner: ['訪花記録'], isLabelled: false });
  check([{ ...flower, lifeStage: '' }], { heading: 'HOST / FLOWER', count: '', inner: ['Flower visits'], isLabelled: false }, 'en');
  check([host, collected], { heading: 'HOST', count: '', inner: ['食草・食樹', '採集植物'], isLabelled: false });
  check([], { heading: 'HOST', count: '', inner: [], isLabelled: false });
  assert.match(render([]).text, /食草情報なし/);
});

test('関係図の欄は、描く食草・訪花が1つでもある種にだけ出す', () => {
  const host = { name: 'ハンノキ', observationType: '文献', plantPart: '葉', lifeStage: '幼虫' };
  assert.equal(hasFoodWebPlants({ name: 'オオミズアオ', hostPlantsDetailed: [host] }), true);
  assert.equal(hasFoodWebPlants({ name: 'オオミズアオ', hostPlants: ['ハンノキ'] }), true);
  assert.equal(hasFoodWebPlants({ name: '訪花だけ', hostPlantsDetailed: [{ ...host, name: 'ウツギ', observationType: '訪花', plantPart: '花', lifeStage: '成虫' }] }), true);
  assert.equal(hasFoodWebPlants({ name: '訪花だけ' }, { ウツギ: ['別の種', '訪花だけ'] }), true);
  for (const hostPlantsDetailed of [
    [], [{ ...host, name: '不明' }], [{ ...host, plantPart: '枯れ葉' }], [{ name: 'アマシバ', observationType: '採集植物' }],
  ]) {
    assert.equal(hasFoodWebPlants({ name: '記録なし', hostPlants: [], hostPlantsDetailed }, { ウツギ: ['別の種'] }), false, JSON.stringify(hostPlantsDetailed));
  }
  assert.equal(hasFoodWebPlants(null), false);
});

test('0件のときの解除ボタンは、押した結果が同じになるものを並べない', () => {
  const labels = { resetAll: 'すべてリセット', searchOnlyClear: '検索のみクリア', clearSearch: '検索をクリア', clearFilters: 'フィルター解除' };
  const buttons = (state) => [...parts.renderEmptyStateActions({ ...state, labels }).matchAll(/<button[^>]*>([^<]*)</g)].map((match) => match[1]);
  assert.deepEqual(buttons({}), []);
  assert.deepEqual(buttons({ hasSearch: true }), ['検索をクリア']);
  assert.deepEqual(buttons({ hasFilters: true }), ['フィルター解除']);
  assert.deepEqual(buttons({ hasGroup: true }), ['すべてリセット']);
  assert.deepEqual(buttons({ hasSearch: true, hasFilters: true }), ['すべてリセット', '検索のみクリア']);
  assert.deepEqual(buttons({ hasSearch: true, hasGroup: true }), ['すべてリセット', '検索のみクリア']);
  assert.deepEqual(buttons({ hasFilters: true, hasGroup: true }), ['すべてリセット', 'フィルター解除']);
});

test('端末の共有を使えない環境では、代わりの共有方法を隠さない', () => {
  const html = parts.renderShare({ url: 'https://example.com/', title: 't', text: 't' });
  assert.match(html, /data-share-alternatives="true" class="contents"/);
  assert.doesNotMatch(html, /<button/);
});
