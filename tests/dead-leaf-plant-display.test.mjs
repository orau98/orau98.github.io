import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import react from '@vitejs/plugin-react';
import { buildDeadLeafMap } from '../src/utils/flowerVisitPlants.js';
import { buildInsectPath } from '../src/utils/insectSlug.js';

const plant = 'ピラカンサ類';
const moth = { id: 'species-1150', name: 'ヒロバミツボシキバガ', scientificName: 'Autosticha imitativa', type: 'moth' };
const beetle = { id: 'species-22647', name: 'ルリカミキリ', type: 'longhornbeetle' };
const leafRecord = { name: plant, plantPart: '枯れ葉', lifeStage: '幼虫', reference: '日本産蛾類標準図鑑3', resourceType: 'substrate' };
const beetleRecord = { name: plant, plantPart: '', lifeStage: '幼虫', reference: '日本産カミキリムシ' };

test('枯れ葉には由来する植物の名前が必要で、基質の名前や未同定の植物を掲載しない', () => {
  const rows = [plant, 'ヤマアリ類の巣材の一部', '広葉樹', '枯れ葉', '落葉', '不明'];
  assert.deepEqual(buildDeadLeafMap([
    { ...moth, deadLeafPlants: rows, hostPlantsDetailed: rows.map(name => ({ ...leafRecord, name })) },
    { name: '不明な基質の蛾', hostPlantsDetailed: [{ name: '巣材', plantPart: '' }] },
  ]), { [plant]: [moth.name] });
});

test('植物詳細の画面で食草と枯れ葉の種名リンクを両言語・両データ形式で区別する', async (t) => {
  const directory = fs.mkdtempSync(path.resolve('node_modules/.plant-display-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  await build({
    configFile: false, plugins: [react()], publicDir: false, logLevel: 'error',
    resolve: { dedupe: ['react', 'react-dom', 'react-router', 'react-router-dom'] },
    ssr: { noExternal: ['react-router', 'react-router-dom'] },
    build: { ssr: 'tests/helpers/renderPlantDetail.jsx', outDir: directory,
      rollupOptions: { output: { entryFileNames: 'render.mjs' } } },
  });
  const { renderPlantDetail } = await import(pathToFileURL(path.join(directory, 'render.mjs')));
  for (const locale of ['ja', 'en']) {
    const prefix = locale === 'en' ? '/en' : '';
    const pathname = prefix + '/plant/' + encodeURIComponent(plant) + '/';
    const render = (props) => renderPlantDetail(pathname, {
      locale, theme: 'light', hostPlants: {}, plantDetails: { [plant]: { family: 'バラ科' } }, ...props,
    });
    for (const catalog of [true, false]) {
      const body = render(catalog ? {
        moths: [{ ...moth, _detail: false, deadLeafPlants: [plant] }],
        longhornbeetles: [{ ...beetle, _detail: false, hostPlants: [plant] }],
        hostPlants: { [plant]: [beetle.name] },
        deadLeafPlants: { [plant]: [moth.name] },
      } : {
        moths: [{ ...moth, hostPlantsDetailed: [leafRecord] }],
        longhornbeetles: [{ ...beetle, hostPlantsDetailed: [beetleRecord] }],
      });
      const initial = render({
        firstPaint: {}, moths: [{ ...moth, hostPlantsDetailed: [leafRecord] }],
        longhornbeetles: [{ ...beetle, hostPlantsDetailed: [beetleRecord] }],
      });
      // 一覧の直後にある特徴欄が、アプリの起動後に押し下げられないようにする。
      const counts = html => html.match(/<span data-plant-count="related"[\s\S]*?<\/div>/)?.[0];
      assert.ok(counts(initial));
      assert.equal(counts(initial), counts(body));
      const map = body.slice(body.indexOf('id="observation-map"'), body.indexOf('id="plant-network"'));
      const graph = body.slice(body.indexOf('id="plant-network"'));
      assert.ok(map.includes(locale === 'ja' ? '日本の観察記録マップ' : 'Observations in Japan'));
      assert.ok(map.includes(locale === 'ja' ? '地図を読み込んでいます' : 'Loading map'));
      assert.ok(graph.includes(locale === 'ja' ? '食草ネットワーク' : 'Insects using this plant'));
      assert.ok(graph.includes(locale === 'ja' ? 'ネットワーク図を読み込んでいます' : 'Loading network graph'));
      assert.doesNotMatch(graph, /data-plant-count|aria-controls="plant-network-panel"/);
      assert.ok(body.includes(locale === 'ja' ? '関連 2種' : '2 species'));
      assert.ok(body.includes(locale === 'ja' ? '食草 1種' : 'Host use 1'));
      assert.ok(body.includes(locale === 'ja' ? '枯れ葉 1種' : 'Dead leaves 1'));
      const dead = body.match(/<section id="dead-leaf-insects"[^>]*>([\s\S]*?)<\/section>/)?.[1];
      assert.ok(dead?.includes(locale === 'ja' ? '枯れ葉の利用' : 'Insects using dead leaves'));
      const mothHref = 'href="' + buildInsectPath(moth, locale) + '"';
      const beetleHref = 'href="' + buildInsectPath(beetle, locale) + '"';
      assert.ok(dead.includes(mothHref));
      assert.ok(!dead.includes(beetleHref));
      const hostHeading = locale === 'ja' ? '食草・寄主' : 'Insects using this plant as a host';
      const host = body.slice(body.indexOf(hostHeading), body.indexOf('<section id="dead-leaf-insects"'));
      assert.ok(host.includes(beetleHref));
      assert.ok(!host.includes(mothHref));
      assert.ok(!body.includes('id="flower-insects"'));
      if (locale === 'ja') {
        assert.ok(body.includes('枯れ葉での飼育'));
        assert.ok(body.includes('第3巻252頁'));
      }
    }
    const deadOnly = render({ moths: [moth], deadLeafPlants: { [plant]: [moth.name] } });
    assert.ok(deadOnly.includes('id="dead-leaf-insects"'));
    assert.ok(!deadOnly.includes(locale === 'ja' ? 'ネットワーク図を読み込んでいます' : 'Loading network graph'));
    const both = render({ moths: [{ ...moth, hostPlantsDetailed: [leafRecord, { ...beetleRecord, plantPart: '葉' }] }] });
    assert.ok(both.includes(locale === 'ja' ? '関連 1種' : '1 species'));
    assert.ok(both.includes(locale === 'ja' ? '食草 1種' : 'Host use 1'));
    assert.ok(both.includes(locale === 'ja' ? '枯れ葉 1種' : 'Dead leaves 1'));
    assert.ok(!both.includes('data-insect-summary'), '写真なしでは一覧の直前に同じ件数を繰り返さない');

    const firstPaint = { plantImageFilenames: [plant + '＿葉表'] };
    const pictured = render({ firstPaint, moths: [{ ...moth, hostPlantsDetailed: [leafRecord, beetleRecord] }] });
    const summary = pictured.match(/<section data-insect-summary[\s\S]*?<\/section>/)?.[0];
    assert.ok(summary?.includes(locale === 'ja' ? '関連昆虫' : 'Related insects'));
    assert.ok(summary.includes(locale === 'ja' ? '1種' : '1 species') && !summary.includes(locale === 'ja' ? '2種' : '2 species'));
    for (const id of ['host-insects', 'dead-leaf-insects']) {
      assert.ok(summary.includes(`href="#${id}"`) && pictured.includes(`id="${id}"`), '関係別に一覧へ移動できる');
    }
    assert.ok(!summary.includes('href="#flower-insects"'));
    const hostOnly = render({ firstPaint, moths: [{ ...moth, hostPlantsDetailed: [beetleRecord, { ...leafRecord, name: '別の植物' }] }] });
    const preview = hostOnly.match(/<section data-insect-summary[\s\S]*?<\/section>/)?.[0];
    assert.ok(preview?.includes(locale === 'ja' ? '出典 1件' : 'Sources (1)'), '別の植物の出典は含めない');
    assert.ok(!render({ firstPaint, moths: [] }).includes('data-insect-summary'));
  }
});
