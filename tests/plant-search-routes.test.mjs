import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { INSECT_SECTION_CONFIGS } from '../src/utils/siteTaxonomy.js';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const write = (root, file, content) => {
  const target = path.join(root, file);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
};
const writeJson = (root, file, data) => write(root, file, JSON.stringify(data));
const read = (root, file) => fs.readFileSync(path.join(root, file), 'utf8');
// Generator modules are also imported by focused render probes. Use their actual CLI entry rather than Node stdin.
function runBundledGenerator(fixture, generatorPath, bundle) {
  writeJson(fixture, 'package.json', { type: 'module' });
  write(fixture, path.relative(fixture, generatorPath), bundle.outputFiles[0].text);
  return spawnSync(process.execPath, [generatorPath], { cwd: fixture, encoding: 'utf8' });
}
const flora = { source: '日本の野生植物 第2巻', printedPage: '359', page: '180' };
const indexHtml = `<!doctype html><html lang="ja"><head>
<title>Home</title><meta name="description" content="Home"><meta name="robots" content="index, follow">
<link rel="canonical" href="https://orau98.github.io/"><link rel="icon" href="/favicon.ico">
<script src="/assets/analytics-loader.js" data-measurement-id="G-MFEQF99G0H"></script>
<script type="module" src="/assets/index-fixture.js"></script><link rel="stylesheet" href="/assets/index-fixture.css">
</head><body><div id="root"></div></body></html>`;

function writePlantRenderFixture(root) {
  const data = 'dist/assets/data-lite/';
  write(root, 'dist/assets/index-fixture.css', '*{box-sizing:border-box}.min-h-screen{min-height:100vh}');
  write(root, 'dist/plant_image_filenames.txt', '');
  writeJson(root, data + 'flower-visit-plants.json', {});
  writeJson(root, data + 'dead-leaf-plants.json', {});
  writeJson(root, data + 'image-index.json', { names: [], exts: {} });
  writeJson(root, data + 'ylist-lite.json', { plants: {}, familiesMap: {}, ordersMap: {}, aliasToCanonical: {} });
  for (const { collectionKey } of INSECT_SECTION_CONFIGS) writeJson(root, data + collectionKey + '.json', []);
}

test('一覧の別名は既存のindexableな正規ページへ入り、薄い植物の直接URLも404にならない', (t) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'plant-route-regression-'));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  write(fixture, 'dist/index.html', indexHtml);
  writePlantRenderFixture(fixture);
  writeJson(fixture, 'dist/assets/data-lite/hostplants.json', {
    統合名: ['蛾A', '蛾B'], 記録1種: ['蛾A'], ピラカンサ類: ['蛾A'],
  });
  writeJson(fixture, 'dist/assets/data-lite/plant-details.json', {
    統合名: { name: '統合名', aliases: ['元表記', '統合名'] },
    ピラカンサ類: { name: 'ピラカンサ類', family: 'バラ科' },
    短いプロフィール: { name: '短いプロフィール', profile: { habit: '多年草' } },
  });
  for (const locale of ['', 'en/']) {
    const canonical = `https://orau98.github.io/${locale}plant/${encodeURIComponent('元表記')}/`;
    const profile = `<!doctype html><html><head><title>元表記の詳細</title>
<meta name="robots" content="index, follow"><link rel="canonical" href="${canonical}"></head>
<body><header class="meta-header"><h1>元表記</h1></header><main><p>昆虫2種の利用記録</p></main></body></html>`;
    write(fixture, `dist/${locale}meta/plant/元表記.html`, profile);
    write(fixture, `dist/${locale}plant/元表記/index.html`, profile);
  }
  const run = () => spawnSync(process.execPath, [path.join(ROOT, 'scripts/postbuild-cleanup.mjs')], { cwd: fixture, encoding: 'utf8' });
  const first = run();
  assert.equal(first.status, 0, first.stdout + first.stderr);
  const routeSeo = JSON.parse(read(fixture, 'dist/assets/data-lite/plant-seo-routes.json'));
  for (const locale of ['ja', 'en']) {
    assert.deepEqual(routeSeo[locale].統合名, { canonicalName: '元表記', indexable: true });
    assert.deepEqual(routeSeo[locale].記録1種, { canonicalName: '記録1種', indexable: false });
  }
  const aliasBefore = read(fixture, 'dist/plant/統合名/index.html');
  for (const locale of ['', 'en/']) {
    const canonical = read(fixture, `dist/${locale}plant/元表記/index.html`);
    const body = canonical.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)[1];
    const fallback = body.match(/<noscript\b[^>]*>([\s\S]*?)<\/noscript>/i);
    assert.ok(fallback && fallback[1].includes('昆虫2種の利用記録'), '出典用の本文はJavaScriptがなくても読める');
    const visible = body.replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, '');
    assert.match(visible, /id="root"[^>]*data-static-profile="plant"/);
    assert.match(visible, /\sdata-profile-header\b/);
    assert.match(visible, /<main\b(?=[^>]*\bid="main-content")(?=[^>]*\sdata-profile-body\b)[^>]*>[\s\S]*?\sdata-route-page\b[\s\S]*?<h1\b/);
    assert.doesNotMatch(visible, /class="[^"]*\bprofile-opening\b/);
    const alias = read(fixture, `dist/${locale}plant/統合名/index.html`);
    assert.ok(alias.includes(`rel="canonical" href="https://orau98.github.io/${locale}plant/${encodeURIComponent('元表記')}/"`));
    assert.match(alias, /name="robots" content="index, follow/);
    assert.match(alias, /window\.history\.replaceState/);
    assert.match(alias, /__PLANT_SEARCH_ALIAS__/);
    for (const name of ['記録1種', '短いプロフィール']) {
      const direct = read(fixture, `dist/${locale}plant/${name}/index.html`);
      assert.match(direct, /name="robots" content="noindex, follow/);
      assert.match(direct, /__SEO_FORCE_NOINDEX__ = true/);
      assert.match(direct, /src="\/assets\/index-fixture.js"/);
      assert.match(direct, /id="root"/);
    }
    assert.equal(fs.existsSync(path.join(fixture, `dist/${locale}plant/削除済み/index.html`)), false);
  }
  const second = run();
  assert.equal(second.status, 0, second.stdout + second.stderr);
  for (const locale of ['', 'en/']) {
    const target = `/${locale}plant/${encodeURIComponent('ピラカンサ類')}/`;
    const oldEntries = ['plant/ピラカンサ新/index.html', 'meta/plant/ピラカンサ新.html'];
    if (!locale) oldEntries.push('meta/plant/ピラカンサ新(バラ科).html');
    for (const old of oldEntries) {
      const html = read(fixture, `dist/${locale}${old}`);
      assert.ok(html.includes(`window.__LEGACY_META_TARGET_PATH__ = "${target}"`));
      assert.match(html, /window\.location\.search \+ window\.location\.hash/);
      assert.ok(html.includes(`rel="canonical" href="https://orau98.github.io${target}"`));
    }
  }
  const normalizeMarkup = (html) => html.replace(/>\s+</g, '><').trim();
  assert.equal(normalizeMarkup(read(fixture, 'dist/plant/統合名/index.html')), normalizeMarkup(aliasBefore));
});

test('本文のあるべき植物が欠落した場合はnoindexへ落とさずビルドを失敗させる', (t) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'plant-route-guard-'));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  write(fixture, 'dist/index.html', indexHtml);
  writePlantRenderFixture(fixture);
  writeJson(fixture, 'dist/assets/data-lite/plant-details.json', {});
  writeJson(fixture, 'dist/assets/data-lite/hostplants.json', { 未生成: ['蛾A', '蛾B'] });
  const run = spawnSync(process.execPath, [path.join(ROOT, 'scripts/postbuild-cleanup.mjs')], { cwd: fixture, encoding: 'utf8' });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /Indexable plant content is missing: ja\/未生成/);
  assert.equal(fs.existsSync(path.join(fixture, 'dist/plant/未生成/index.html')), false);
});

test('英語メタ生成は既に確定した植物名を古い別名索引で別植物へ移さず、写真のみのページもindexを保つ', async (t) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'plant-meta-regression-'));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  const dataRoot = 'public/assets/data-lite/';
  writeJson(fixture, dataRoot + 'moths.json', [
    { id: 'species-1', name: '蛾A', scientificName: 'Testa alpha', type: 'moth', hostPlants: ['チシャノキ'] },
    { id: 'species-2', name: '蛾B', scientificName: 'Testa beta', type: 'moth', hostPlants: ['チシャノキ'] },
    { id: 'species-3', name: '蛾C', scientificName: 'Testa gamma', type: 'moth',
      hostPlantsDetailed: [{ name: 'チシャノキ', plantPart: '枯れ葉', resourceType: 'substrate' }] },
  ]);
  writeJson(fixture, dataRoot + 'hostplants.json', { チシャノキ: ['蛾A', '蛾B'] });
  writeJson(fixture, dataRoot + 'flower-visit-plants.json', { 訪花のみ: ['蛾A', '蛾B'] });
  writeJson(fixture, dataRoot + 'dead-leaf-plants.json', { チシャノキ: ['蛾C'] });
  writeJson(fixture, dataRoot + 'plant-details.json', {
    チシャノキ: { name: 'チシャノキ', scientificName: 'Ehretia acuminata', aliases: ['チシャノキ'] },
    写真のみ: { name: '写真のみ', scientificName: 'Photo test', profile: { habit: '多年草' } },
    訪花のみ: { name: '訪花のみ', scientificName: 'Flower test' },
  });
  writeJson(fixture, dataRoot + 'ylist-lite.json', { aliasToCanonical: { チシャノキ: 'エゴノキ' }, plants: {} });
  write(fixture, 'public/images/plants/写真のみ.png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aM1sAAAAASUVORK5CYII=', 'base64'));
  const fakeGenerator = path.join(fixture, 'scripts/generate-meta-en-pages.mjs');
  const bundle = await build({ entryPoints: [path.join(ROOT, 'scripts/generate-meta-en-pages.mjs')],
    bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent',
    define: { 'import.meta.url': JSON.stringify(pathToFileURL(fakeGenerator).href) },
    // この最小データには統合済み昆虫を入れない。植物生成とは独立した監査台帳だけ空にする。
    plugins: [{ name: 'empty-insect-merge-inventory', setup(builder) {
      builder.onLoad({ filter: /mergedTaxonRedirects\.mjs$/ }, () => ({
        contents: 'export const loadMergedTaxonRedirects = () => [];', loader: 'js',
      }));
      // These synthetic plant-only fixtures contain no archived insect owners.
      builder.onLoad({ filter: /structural7Redirects\.mjs$/ }, () => ({
        contents: 'export const queueStructural7Redirects = () => new Set();', loader: 'js',
      }));
      builder.onLoad({ filter: /toyamaiRedirects\.mjs$/ }, () => ({
        contents: 'export const queueToyamaiRedirects = () => new Set();', loader: 'js',
      }));
      builder.onLoad({ filter: /scolytinae2Redirects\.mjs$/ }, () => ({
        contents: 'export const queueScolytinae2Redirects = () => new Set();', loader: 'js',
      }));
      builder.onLoad({ filter: /miccolamia22679Redirects\.mjs$/ }, () => ({
        contents: 'export const queueMiccolamiaRedirects = () => new Set();', loader: 'js',
      }));
    } }],
  });
  const run = runBundledGenerator(fixture, fakeGenerator, bundle);
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const map = JSON.parse(read(fixture, 'public/seo-route-map.plants.json'));
  assert.ok(map.チシャノキ, '昆虫2種の通常ページがindex対象として生成される');
  assert.equal(map.エゴノキ, undefined, '別植物へ転送しない');
  const html = read(fixture, `public/${map.チシャノキ.slice(1)}`);
  assert.match(html, /Ehretia acuminata/);
  assert.match(html, /Uses dead leaves/);
  assert.match(html, /Testa gamma/);
  assert.match(html, /name="robots" content="index, follow/);
  assert.ok(map.写真のみ, '写真のあるページは従来のindex基準を満たす');
  assert.ok(map.訪花のみ, '訪花だけでも2昆虫の記録があるページをnoindexへ落とさない');
  assert.ok(fs.existsSync(path.join(fixture, 'public/en/plant/チシャノキ/index.html')));
});

test('日本語メタ生成も写真のある短いプロフィールには本文とindexableな正規URLを用意する', async (t) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'plant-photo-regression-'));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  write(fixture, 'normalized_data/insects.csv', 'insect_id,japanese_name,scientific_name,family,family_jp\nspecies-1,蛾A,Testa alpha,Noctuidae,ヤガ科\nspecies-2,蛾B,Testa beta,Noctuidae,ヤガ科\n');
  write(fixture, 'normalized_data/hostplants.csv', 'record_id,insect_id,plant_name,plant_family\n1,species-1,アオダモ,モクセイ科\n2,species-2,コバノトネリコ,モクセイ科\n');
  write(fixture, 'normalized_data/general_notes.csv', 'record_id,insect_id,note_type,note\n');
  writeJson(fixture, 'public/assets/data-lite/plant-details.json', {
    写真のみ: { name: '写真のみ', scientificName: 'Photo test', aliases: ['写真のみ'], profile: { habit: '多年草' } },
    アオダモ: { name: 'アオダモ', scientificName: 'Fraxinus lanuginosa f. serrata', familyName: 'モクセイ科', aliases: ['アオダモ', 'コバノトネリコ'] },
    ケアオダモ: { name: 'ケアオダモ', scientificName: 'Fraxinus lanuginosa f. lanuginosa', familyName: 'モクセイ科', profile: flora, aliases: ['ケアオダモ'], ambiguousAliases: ['アオダモ'] },
    マルバアオダモ: { name: 'マルバアオダモ', scientificName: 'Fraxinus sieboldiana', familyName: 'モクセイ科', profile: flora, aliases: ['マルバアオダモ'] },
  });
  write(fixture, 'public/images/plants/写真のみ.png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aM1sAAAAASUVORK5CYII=', 'base64'));
  const fakeGenerator = path.join(fixture, 'scripts/generate-meta-pages.js');
  const bundle = await build({ entryPoints: [path.join(ROOT, 'scripts/generate-meta-pages.js')],
    bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent',
    define: { 'import.meta.url': JSON.stringify(pathToFileURL(fakeGenerator).href) },
    plugins: [{ name: 'empty-insect-merge-inventory', setup(builder) {
      builder.onLoad({ filter: /mergedTaxonRedirects\.mjs$/ }, () => ({
        contents: 'export const loadMergedTaxonRedirects = () => [];', loader: 'js',
      }));
      // These synthetic plant-only fixtures contain no archived insect owners.
      builder.onLoad({ filter: /structural7Redirects\.mjs$/ }, () => ({
        contents: 'export const queueStructural7Redirects = () => new Set();', loader: 'js',
      }));
      builder.onLoad({ filter: /toyamaiRedirects\.mjs$/ }, () => ({
        contents: 'export const queueToyamaiRedirects = () => new Set();', loader: 'js',
      }));
      builder.onLoad({ filter: /scolytinae2Redirects\.mjs$/ }, () => ({
        contents: 'export const queueScolytinae2Redirects = () => new Set();', loader: 'js',
      }));
      builder.onLoad({ filter: /miccolamia22679Redirects\.mjs$/ }, () => ({
        contents: 'export const queueMiccolamiaRedirects = () => new Set();', loader: 'js',
      }));
    } }],
  });
  const run = runBundledGenerator(fixture, fakeGenerator, bundle);
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const html = read(fixture, 'public/meta/plant/写真のみ.html');
  assert.match(html, /name="robots" content="index, follow/);
  assert.match(html, /<h1[^>]*>写真のみ<\/h1>/);
  assert.ok(fs.existsSync(path.join(fixture, 'public/plant/写真のみ/index.html')));
  // 同じ植物と確かめた2つの和名は、どちらのページにも両方の名前の記録を載せる
  for (const name of ['アオダモ', 'コバノトネリコ']) {
    assert.match(read(fixture, `public/meta/plant/${name}.html`), /食草・寄主記録2種/, name);
  }
});

test('OCR redirects retain the historical URLs for one verified plant', async () => {
  const { FORMER_PLANT_ROUTES, getFormerPlantMetaPaths } = await import('../src/utils/siteTaxonomy.js');
  assert.equal(FORMER_PLANT_ROUTES.get('ベニバナイチャクソウ').currentName, 'ベニバナイチヤクソウ');
  assert.deepEqual(getFormerPlantMetaPaths('ベニバナイチャクソウ', 'ja'), [
    'meta/plant/ベニバナイチャクソウ.html', 'meta/plant/ベニバナイチャクソウ(イチャクソウ科).html',
  ]);
  assert.deepEqual(getFormerPlantMetaPaths('ルバマンサク', 'ja'), ['meta/plant/ルバマンサク.html']);
  assert.deepEqual(getFormerPlantMetaPaths('シマセンプリ', 'en'), []);
  assert.equal(FORMER_PLANT_ROUTES.get('シマセンプリ').currentName, 'シマセンブリ');
  for (const [old, name, family] of [
    ['エゾノヘビイチゴ', 'エゾヘビイチゴ', 'バラ科'], ['カンショ', 'サツマイモ', 'ヒルガオ科'],
    ['ニンドウ', 'スイカズラ', 'スイカズラ科'],
  ]) {
    assert.equal(FORMER_PLANT_ROUTES.get(old).currentName, name);
    assert.deepEqual(getFormerPlantMetaPaths(old, 'ja'), [
      `meta/plant/${old}.html`, `meta/plant/${old}(${family}).html`,
    ]);
    assert.deepEqual(getFormerPlantMetaPaths(old, 'en'), []);
  }
  for (const name of ['オナラ', 'スミレ', 'キンメヤナギ', 'タブノキの枯れ葉', 'サンザシ属およびリンゴ属']) {
    assert.equal(FORMER_PLANT_ROUTES.get(name), undefined);
  }
});

test('verified English source-spelling links use existing accepted English routes without changing Japanese routes', (t) => {
  const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'en-source-plant-alias-'));
  t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
  write(fixture, 'dist/index.html', indexHtml);
  writePlantRenderFixture(fixture);
  const pairs = [['シンジュ', 'ニワウルシ'], ['ヨグソミネバリ', 'ミズメ'], ['イロハカエデ', 'イロハモミジ'], ['タカオカエデ', 'イロハモミジ'], ['ホソバタブ', 'アオガシ'], ['ヤブガラシ', 'ヤブカラシ'], ['リュウキュウエノキ', 'クワノハエノキ'], ['コウシュンモダマ', 'ヒメモダマ'],
    ['アイヅシモツケ', 'アイズシモツケ'],
    ['アシ', 'ヨシ'],
    ['オオバヤナギ', 'トカチヤナギ'],
    ['ナガバノタチツボスミレ', 'ナガバタチツボスミレ'],
    ['ヒョウタンボク', 'キンギンボク'],
    ['ポーポー', 'ポポー'],
  ];
  // This English target is a noindex profile. Its alias must inherit that setting.
  const noindexTarget = 'ナガバタチツボスミレ';
  const hostPlants = {}, plantDetails = {}, aliasToCanonical = {};
  const ylist = { plants: {}, familiesMap: {}, ordersMap: {}, aliasToCanonical };
  for (const [alias, accepted] of [...pairs, ['未確認別名', '別種']]) {
    hostPlants[accepted] = ['蛾A', '蛾B'];
    plantDetails[accepted] = { name: accepted, aliases: [...new Set([...(plantDetails[accepted]?.aliases || []), alias, accepted])] };
    aliasToCanonical[alias] = accepted;
    for (const locale of ['', 'en/']) {
      for (const name of locale ? [accepted] : [alias, accepted]) {
        const canonical = `https://orau98.github.io/${locale}plant/${encodeURIComponent(name)}/`;
        const robots = locale && name === noindexTarget ? 'noindex, follow' : 'index, follow';
        const profile = `<!doctype html><html><head><title>${name}</title><meta name="robots" content="${robots}"><link rel="canonical" href="${canonical}"></head><body><header class="meta-header"><h1>${name}</h1></header><main><p>昆虫2種の利用記録</p></main></body></html>`;
        write(fixture, `dist/${locale}meta/plant/${name}.html`, profile);
        write(fixture, `dist/${locale}plant/${name}/index.html`, profile);
      }
    }
  }
  writeJson(fixture, 'dist/assets/data-lite/hostplants.json', hostPlants);
  writeJson(fixture, 'dist/assets/data-lite/plant-details.json', plantDetails);
  writeJson(fixture, 'dist/assets/data-lite/ylist-lite.json', ylist);
  const run = () => spawnSync(process.execPath, [path.join(ROOT, 'scripts/postbuild-cleanup.mjs')], { cwd: fixture, encoding: 'utf8' });
  const first = run();
  assert.equal(first.status, 0, first.stdout + first.stderr);
  const routeMap = JSON.parse(read(fixture, 'dist/assets/data-lite/plant-seo-routes.json'));
  for (const [alias, accepted] of pairs) {
    const en = read(fixture, `dist/en/plant/${alias}/index.html`);
    const target = `/en/plant/${encodeURIComponent(accepted)}/`;
    assert.ok(en.includes(`rel="canonical" href="https://orau98.github.io${target}"`));
    assert.ok(en.includes(`window.__LEGACY_META_TARGET_PATH__ = "${target}"`));
    assert.match(en, /__EN_SOURCE_PLANT_ALIAS__/);
    assert.deepEqual(routeMap.en[alias], { canonicalName: accepted, indexable: accepted !== noindexTarget });
    assert.deepEqual(routeMap.en[alias], routeMap.en[accepted]);
    assert.deepEqual(routeMap.ja[alias], { canonicalName: alias, indexable: true });
    assert.ok(read(fixture, `dist/plant/${alias}/index.html`).includes(`rel="canonical" href="https://orau98.github.io/plant/${encodeURIComponent(alias)}/"`));
  }
  assert.equal(fs.existsSync(path.join(fixture, 'dist/en/plant/未確認別名/index.html')), false);
  const second = run();
  assert.equal(second.status, 0, second.stdout + second.stderr);
  const repeatedMap = JSON.parse(read(fixture, 'dist/assets/data-lite/plant-seo-routes.json'));
  assert.deepEqual(repeatedMap, routeMap);

  // If either dictionary stops supporting a pair, discard only the obsolete English alias.
  aliasToCanonical['ポーポー'] = '別種';
  plantDetails['キンギンボク'].aliases = ['キンギンボク'];
  writeJson(fixture, 'dist/assets/data-lite/ylist-lite.json', ylist);
  writeJson(fixture, 'dist/assets/data-lite/plant-details.json', plantDetails);
  const changed = run();
  assert.equal(changed.status, 0, changed.stdout + changed.stderr);
  const changedMap = JSON.parse(read(fixture, 'dist/assets/data-lite/plant-seo-routes.json'));
  for (const alias of ['ポーポー', 'ヒョウタンボク']) {
    assert.equal(changedMap.en[alias], undefined);
    assert.equal(fs.existsSync(path.join(fixture, 'dist/en/plant', alias, 'index.html')), false);
    assert.deepEqual(changedMap.ja[alias], routeMap.ja[alias]);
  }
  assert.deepEqual(changedMap.en['アシ'], routeMap.en['アシ']);
});

test('reviewed Fraxinus form preserves Japanese source URL and canonicalizes only the English alias after postbuild', (t) => {
  for (const valid of [true, false]) {
    const fixture = fs.mkdtempSync(path.join(os.tmpdir(), 'reviewed-aodamo-route-'));
    t.after(() => fs.rmSync(fixture, { recursive: true, force: true }));
    write(fixture, 'dist/index.html', indexHtml);
    writePlantRenderFixture(fixture);
    const plantDetails = {
      アオダモ: { name:'アオダモ', scientificName: valid ? 'Fraxinus lanuginosa f. serrata' : 'Fraxinus other', familyName:'モクセイ科', aliases:['アオダモ','コバノトネリコ'] },
      ケアオダモ: { name:'ケアオダモ', scientificName:'Fraxinus lanuginosa f. lanuginosa', familyName:'モクセイ科', profile:flora, aliases:['ケアオダモ'], ambiguousAliases:['アオダモ'] },
      マルバアオダモ: { name:'マルバアオダモ', scientificName:'Fraxinus sieboldiana', familyName:'モクセイ科', profile:flora, aliases:['マルバアオダモ'] },
    };
    writeJson(fixture, 'dist/assets/data-lite/hostplants.json', { アオダモ:['蛾A','蛾B'], マルバアオダモ:['蛾C','蛾D'] });
    writeJson(fixture, 'dist/assets/data-lite/plant-details.json', plantDetails);
    writeJson(fixture, 'dist/assets/data-lite/ylist-lite.json', { plants:{}, aliasToCanonical:{ コバノトネリコ:'アオダモ' } });
    for (const locale of ['', 'en/']) {
      for (const name of [...Object.keys(plantDetails), ...(!locale ? ['コバノトネリコ'] : [])]) {
        const canonical = `https://orau98.github.io/${locale}plant/${encodeURIComponent(name)}/`;
        const robots = name === 'ケアオダモ' ? 'noindex, follow' : 'index, follow';
        const profile = `<!doctype html><html><head><title>${name}</title><meta name="robots" content="${robots}"><link rel="canonical" href="${canonical}"></head><body><header class="meta-header"><h1>${name}</h1></header><main><p>植物関係の資料</p></main></body></html>`;
        write(fixture, `dist/${locale}meta/plant/${name}.html`, profile);
        write(fixture, `dist/${locale}plant/${name}/index.html`, profile);
      }
    }
    // The pre-existing Japanese and accepted English entries are generated first.
    // The guarded EN alias must be created by postbuild, not treated as an independent profile.
    const run = () => spawnSync(process.execPath, [path.join(ROOT,'scripts/postbuild-cleanup.mjs')],{cwd:fixture,encoding:'utf8'});
    const first=run(); assert.equal(first.status,0,first.stdout+first.stderr);
    const seo=JSON.parse(read(fixture,'dist/assets/data-lite/plant-seo-routes.json'));
    assert.deepEqual(seo.ja.コバノトネリコ,{canonicalName:'コバノトネリコ',indexable:true});
    assert.deepEqual(seo.en.アオダモ,{canonicalName:'アオダモ',indexable:true});
    assert.deepEqual(seo.en.ケアオダモ,{canonicalName:'ケアオダモ',indexable:false});
    assert.deepEqual(seo.en.マルバアオダモ,{canonicalName:'マルバアオダモ',indexable:true});
    const aliasFile='dist/en/plant/コバノトネリコ/index.html';
    if (valid) {
      const target='/en/plant/'+encodeURIComponent('アオダモ')+'/';
      const alias=read(fixture,aliasFile);
      assert.deepEqual(seo.en.コバノトネリコ,{canonicalName:'アオダモ',indexable:true});
      assert.ok(alias.includes(`rel="canonical" href="https://orau98.github.io${target}"`));
      assert.ok(alias.includes(`window.__LEGACY_META_TARGET_PATH__ = "${target}"`));
      assert.match(alias,/__EN_SOURCE_PLANT_ALIAS__/);
    } else {
      assert.equal(seo.en.コバノトネリコ,undefined);
      assert.equal(fs.existsSync(path.join(fixture,aliasFile)),false);
    }
    const second=run(); assert.equal(second.status,0,second.stdout+second.stderr);
    assert.deepEqual(JSON.parse(read(fixture,'dist/assets/data-lite/plant-seo-routes.json')),seo);
  }
});
