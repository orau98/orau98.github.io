import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test, { after, before } from 'node:test';
import { pathToFileURL } from 'node:url';
import react from '@vitejs/plugin-react';
import { build } from 'vite';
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

test('食草の全行が同じ出典1件なら見出しの下に一度だけ示し、行ごとの頁と備考は残す', () => {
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
  assert.equal(shared.text.split('出典（全4件共通）').length, 2);
  assert.match(shared.text, /出典（全4件共通） \S+（編） \(2011\) 日本産蛾類標準図鑑 1/);
  assert.deepEqual(shared.toggles.sort(), ['クスノキの記録の詳細', 'コナラの記録の詳細']);
  assert.match(render([record('ハンノキ'), record('コナラ')], 'en').text, /Source \(all 2 plants\)/);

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
