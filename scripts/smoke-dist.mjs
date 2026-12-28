import fs from 'fs';
import { WITHDRAWN_PLANT_RECORDS, getPlantWithdrawal } from '../src/utils/withdrawnPlantRecords.js';
import path from 'path';
import { buildInsectPath } from '../src/utils/insectSlug.js';
import { splitInsectScientificName } from '../src/utils/insectScientificName.js';
import { buildPlantPath, FORMER_PLANT_ROUTES, getFormerPlantTarget, getFormerPlantMetaPaths, getPreviousInsectSection, INSECT_SECTION_CONFIGS } from '../src/utils/siteTaxonomy.js';
import { loadMothMergedTaxonRedirects } from './lib/mergedTaxonRedirects.mjs';
import { DIST_DIR, PUBLIC_DIR, assert, readDistJson, readDistText, readPublicText, siteUrlToDistRelativeFile } from './lib/distSmoke/artifacts.mjs';
import { checkButterflyHub } from './lib/distSmoke/butterflyHub.mjs';
import { checkInsectRoutes } from './lib/distSmoke/insectRoutes.mjs';
import { checkMergedIdRedirects } from './lib/distSmoke/mergedIdRedirects.mjs';
import {
  assertAnalyticsLoader,
  assertLegacyMetaCompatibility,
  assertSiteIconLinks,
  assertStandardProfile,
  elementContents,
  hasIndexFollowRobots,
  noScriptContent,
} from './lib/distSmoke/pageAssertions.mjs';
import { SITE_ICON_VERSION } from '../src/utils/siteBrand.js';
import { getPlantObservationGuide } from '../src/utils/plantObservationGuides.js';

const RESPONSIVE_IMAGES_SKIPPED = process.env.SKIP_RESPONSIVE_IMAGES === '1';
const REQUIRED_FILES = [
  'index.html',
  '.nojekyll',
  'favicon.ico',
  'favicon-48.png',
  'favicon-192.png',
  'favicon.svg',
  'apple-touch-icon.png',
  'site.webmanifest',
  'quiz/index.html',
  'en/index.html',
  'en/quiz/index.html',
  'moth/index.html',
  'plant/index.html',
  'en/moth/index.html',
  'en/plant/index.html',
  'meta/butterfly/index.html',
  'meta/moth/index.html',
  'meta/plant/index.html',
  'meta/plant/グスクカンアオイ.html',
  'meta/plant/アカミノルイヨウショウマ.html',
  'meta/plant/ナガバギシギシ.html',
  'meta/plant/キハダ.html',
  'en/meta/moth/index.html',
  'en/meta/plant/index.html',
  'robots.txt',
  'ads.txt',
  'sitemap.txt',
  'sitemap.xml',
  'sitemap-index.xml',
  'sitemap_index.xml',
  'search-console-submit.xml',
  'search-console-submit.txt',
  'search-console-discovery-seed.xml',
  'search-console-discovery-seed.txt',
  'sitemap-core.xml',
  'sitemap-all.txt',
  'opensearch.xml',
  'sitemap.html',
];

// Runtime data contract: every file the SPA fetches at runtime.
// If one of these is missing the deployed site silently degrades
// (404 responses are masked by fetch fallbacks), so fail the build here.
// Keep in sync with scripts/sync-public-insects-csv.mjs and src data loaders.
const RUNTIME_DATA_FILES = [
  'insects.csv',
  'hostplants.csv',
  'general_notes.csv',
  'image_filenames.txt',
  'image_extensions.json',
  'plant_image_filenames.txt',
  'instagram_posts.json',
  'instagram_posts.txt',
  'instagram_latest.txt',
  'assets/data-lite/manifest.json',
  'assets/data-lite/moths.json',
  'assets/data-lite/butterflies.json',
  'assets/data-lite/beetles.json',
  'assets/data-lite/longhornbeetles.json',
  'assets/data-lite/barkbeetles.json',
  'assets/data-lite/leafbeetles.json',
  'assets/data-lite/aphids.json',
  ...INSECT_SECTION_CONFIGS.map(
    (section) => `assets/data-lite/catalog/${section.collectionKey}.json`,
  ),
  'assets/data-lite/hostplants.json',
  'assets/data-lite/plant-details.json',
  'assets/data-lite/plant-details-lite.json',
  'assets/data-lite/plant-profiles/0.json',
  'assets/data-lite/catalog/home-preview.json',
  ...INSECT_SECTION_CONFIGS.map(
    (section) => `assets/data-lite/species/${section.collectionKey}/0.json`,
  ),
  'assets/data-lite/flower-visit-plants.json',
  'assets/data-lite/dead-leaf-plants.json',
  'assets/data-lite/image-index.json',
  'assets/data-lite/ylist-lite.json',
  'assets/data-lite/index.json',
  'assets/data-lite/full-dataset.json',
];

assert(
  hasIndexFollowRobots('<meta content="index, follow" name="robots">'),
  'robots parser must accept index, follow regardless of attribute order',
);
assert(
  !hasIndexFollowRobots('<meta name="robots" content="noindex, follow">') &&
    !hasIndexFollowRobots('<meta name="robots" content="index, nofollow">'),
  'robots parser must reject noindex and nofollow directives',
);

assert(fs.existsSync(DIST_DIR), 'dist directory not found');

for (const relativePath of REQUIRED_FILES) {
  const fullPath = path.join(DIST_DIR, relativePath);
  assert(fs.existsSync(fullPath), `missing dist artifact: ${relativePath}`);
}

const faviconIco = fs.readFileSync(path.join(DIST_DIR, 'favicon.ico'));
assert(
  faviconIco.length > 6 &&
    faviconIco.readUInt16LE(0) === 0 &&
    faviconIco.readUInt16LE(2) === 1,
  'favicon.ico must be a valid Windows icon resource',
);
const siteManifest = readDistJson('site.webmanifest');
assert(
  Array.isArray(siteManifest.icons) &&
    siteManifest.icons.length > 0 &&
    siteManifest.icons.every(({ src }) => String(src).endsWith(`?v=${SITE_ICON_VERSION}`)),
  'site.webmanifest must point to the cache-busted leaf icon set',
);

for (const relativePath of ['robots.txt', 'sitemap.xml', 'sitemap-en-moth.xml']) {
  const publicPath = path.join(PUBLIC_DIR, relativePath);
  assert(
    fs.existsSync(publicPath) && readDistText(relativePath) === fs.readFileSync(publicPath, 'utf8'),
    `${relativePath} must match the freshly generated public discovery artifact`,
  );
}

const englishHomeHtml = readDistText('en/index.html');
const englishHead = englishHomeHtml.match(/<head\b[^>]*>([\s\S]*?)<\/head>/i)?.[1] || '';
const englishBody = englishHomeHtml.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] || '';
assert(englishHead, 'en/index.html must contain a valid head element');
assert(
  !/<(?:section|h1|h2|p|div|ul|li)\b/i.test(englishHead),
  'en/index.html head must not contain body-only content from the no-JavaScript fallback',
);
assert(
  englishHead.includes('<title>Insects and Host Plants of Japan</title>') &&
    englishHead.includes('<link rel="canonical" href="https://orau98.github.io/en/">') &&
    englishHead.includes('hreflang="en" href="https://orau98.github.io/en/"') &&
    englishHead.includes('hreflang="x-default" href="https://orau98.github.io/"'),
  'en/index.html title, canonical, and hreflang metadata must remain inside head',
);
assert(
  /<noscript>[\s\S]*?<section\b/.test(englishBody),
  'en/index.html must keep the English no-JavaScript navigation inside body',
);

const japaneseHomeHtml = readDistText('index.html');
assertSiteIconLinks(japaneseHomeHtml, 'index.html');
// GA計測の回帰防止:
// (1) すべての着地ページ（ホーム・ハブシェル・種/植物ルートシェル）に
//     gtagローダが載っていること。シェルに無いと詳細URL直リンクの
//     セッションが丸ごと未計測になる。
// (2) index.html は js/config を page_view より先にキューへ積むこと。
//     順序が逆だと直帰セッションの初回 page_view が GA4 で破棄され得る。
assertAnalyticsLoader(japaneseHomeHtml, 'index.html');
{
  const configPosition = japaneseHomeHtml.indexOf("window.gtag('config', 'G-MFEQF99G0H'");
  const loaderPosition = japaneseHomeHtml.indexOf('var loadAnalytics');
  assert(
    configPosition !== -1 && loaderPosition !== -1 && configPosition < loaderPosition,
    "index.html must queue gtag('js')/gtag('config') before the deferred loader so the first page_view is never processed ahead of config",
  );
}
for (const shellPath of [
  'moth/index.html',
  'plant/index.html',
  'en/moth/index.html',
  'en/plant/index.html',
  'en/index.html',
  'quiz/index.html',
  '404.html',
]) {
  assertAnalyticsLoader(readDistText(shellPath), shellPath);
}

const hubShellChecks = [
  { file: 'moth/index.html', canonical: 'https://orau98.github.io/moth/' },
  { file: 'plant/index.html', canonical: 'https://orau98.github.io/plant/' },
  { file: 'en/moth/index.html', canonical: 'https://orau98.github.io/en/moth/' },
  { file: 'en/plant/index.html', canonical: 'https://orau98.github.io/en/plant/' },
];
for (const { file, canonical } of hubShellChecks) {
  const hubHtml = readDistText(file);
  assert(
    hasIndexFollowRobots(hubHtml) &&
      hubHtml.includes(`rel="canonical" href="${canonical}"`) &&
      !/http-equiv=["']refresh["']/i.test(hubHtml),
    `hub shell must be indexable and self-canonical: ${file}`,
  );
}
const japaneseHomeBody = japaneseHomeHtml.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i)?.[1] || '';
const japaneseHomeNoscript = japaneseHomeBody.match(/<noscript>([\s\S]*?)<\/noscript>/i)?.[1] || '';
assert(
  japaneseHomeNoscript.includes('JavaScript が無効な環境では') &&
    japaneseHomeNoscript.includes('植物・科から探す') &&
    japaneseHomeNoscript.includes('/moth/') &&
    japaneseHomeNoscript.includes('/plant/') &&
    !japaneseHomeNoscript.includes('/meta/'),
  'Japanese home must retain generic static navigation when JavaScript is unavailable',
);

const staticIndexTargets = [
  '/meta/butterfly/index.html',
  '/meta/moth/index.html',
  '/meta/plant/index.html',
  '/en/meta/butterfly/index.html',
  '/en/meta/moth/index.html',
  '/en/meta/plant/index.html',
];
for (const targetUrl of staticIndexTargets) {
  const targetPath = targetUrl.replace(/^\/+/, '');
  assert(
    fs.existsSync(path.join(DIST_DIR, targetPath)),
    `static index target is missing: ${targetUrl}`,
  );
  const targetHtml = readDistText(targetPath);
  const cleanHubUrl = targetUrl.startsWith('/en/')
    ? targetUrl.includes('/plant/') ? '/en/plant/' : '/en/moth/'
    : targetUrl.includes('/plant/') ? '/plant/' : '/moth/';
  assert(
    targetHtml.includes('window.__LEGACY_META_COMPATIBILITY__') &&
      targetHtml.includes('<div id="root"></div>') &&
      targetHtml.includes(`rel="canonical" href="https://orau98.github.io${cleanHubUrl}"`) &&
      targetHtml.includes('window.history.replaceState') &&
      !/http-equiv=["']refresh["']/i.test(targetHtml) &&
      !/window\.location\.replace\(/.test(targetHtml),
    `legacy index must enter the clean React hub without reloading: ${targetUrl}`,
  );
}

for (const relativePath of RUNTIME_DATA_FILES) {
  const fullPath = path.join(DIST_DIR, relativePath);
  assert(
    fs.existsSync(fullPath) && fs.statSync(fullPath).size > 0,
    `missing or empty runtime data file: ${relativePath}`,
  );
}

const englishRouteMaps = {
  insects: readDistJson('seo-route-map.insects.json'),
  plants: readDistJson('seo-route-map.plants.json'),
};
for (const [mapName, routeMap] of Object.entries(englishRouteMaps)) {
  for (const [key, href] of Object.entries(routeMap)) {
    const targetRelativePath = decodeURIComponent(new URL(href, 'https://orau98.github.io').pathname)
      .replace(/^\/+/, '');
    const targetPath = path.join(DIST_DIR, targetRelativePath);
    assert(fs.existsSync(targetPath), `${mapName} route map target is missing: ${key} -> ${href}`);
    assert(
      hasIndexFollowRobots(readDistText(targetRelativePath)),
      `${mapName} route map target must be indexable: ${key} -> ${href}`,
    );
  }
}

const plantSeoRoutes = readDistJson('assets/data-lite/plant-seo-routes.json');
for (const locale of ['ja', 'en']) {
  const prefix = locale === 'en' ? 'en/' : '';
  const plantSitemap = readDistText(locale === 'en' ? 'sitemap-en-plant.xml' : 'sitemap-plant.xml');
  for (const name of WITHDRAWN_PLANT_RECORDS.keys()) {
    const target = buildPlantPath(name, locale);
    const notice = getPlantWithdrawal(name, locale);
    const html = readDistText(`${prefix}plant/${name}/index.html`);
    assert(!plantSitemap.includes(target) && !Object.hasOwn(plantSeoRoutes[locale], name),
      `Withdrawn plant record listed: ${target}`);
    assert(html.includes('name="robots" content="noindex, follow') && html.includes(notice.heading)
      && html.includes(`rel="canonical" href="https://orau98.github.io${target}"`),
      `Missing non-indexable withdrawal notice: ${target}`);
    for (const link of notice.links) {
      assert(html.includes(`href="${link.path}"`) && readDistText(decodeURIComponent(link.path.slice(1)) + 'index.html'),
        `Missing insect link in ${target}: ${link.path}`);
    }
  }
  for (const formerName of FORMER_PLANT_ROUTES.keys()) {
    const currentName = getFormerPlantTarget(formerName, locale);
    const target = buildPlantPath(currentName, locale);
    assert(!plantSitemap.includes(buildPlantPath(formerName, locale)), `Retired plant leaked into sitemap: ${formerName}`);
    assert(!Object.hasOwn(plantSeoRoutes[locale], formerName), `Retired plant still listed: ${formerName}`);
    assert(plantSeoRoutes[locale][currentName]?.canonicalName === currentName, `Missing canonical plant: ${target}`);
    for (const entry of [`${prefix}plant/${formerName}/index.html`, ...getFormerPlantMetaPaths(formerName, locale)]) {
      const html = readDistText(entry);
      assert(html.includes(`rel="canonical" href="https://orau98.github.io${target}"`)
        && html.includes(`window.__LEGACY_META_TARGET_PATH__ = "${target}"`),
      `Retired plant URL must open ${target}: ${entry}`);
    }
  }
}

const pyracanthaPage = readDistText('plant/ピラカンサ類/index.html');
const pyracanthaHosts = readDistJson('assets/data-lite/hostplants.json').ピラカンサ類 || [];
const pyracanthaDeadLeaves = readDistJson('assets/data-lite/dead-leaf-plants.json').ピラカンサ類 || [];
assert(pyracanthaHosts.includes('ルリカミキリ') && !pyracanthaHosts.includes('ヒロバミツボシキバガ')
  && pyracanthaDeadLeaves.includes('ヒロバミツボシキバガ'), 'Keep the dead-leaf record separate from living host plants');
assert(pyracanthaPage.includes('枯れ葉') && /dead[- ]lea(?:f|ves)/i.test(readDistText('en/plant/ピラカンサ類/index.html')),
  'Pyracantha pages must identify use of dead leaves in both languages');
for (const [type, name] of [['longhornbeetle', 'ルリカミキリ'], ['moth', 'ヒロバミツボシキバガ']]) {
  assert(pyracanthaPage.includes(`href="/${type}/${encodeURIComponent(name)}/"`),
    `ピラカンサ類 must link to its recorded insect: ${name}`);
}

const exactScientificPlantLinkCases = [
  {
    source: 'meta/moth/species-0353.html',
    scientificName: 'Artemisia maritima',
    canonicalName: 'ミブヨモギ',
  },
  {
    source: 'meta/moth/species-0680.html',
    scientificName: 'Salix caprea',
    canonicalName: 'バッコヤナギ',
  },
];
for (const { source, scientificName, canonicalName } of exactScientificPlantLinkCases) {
  const html = readPublicText(source);
  const canonicalHref = `/plant/${encodeURIComponent(canonicalName)}/`;
  const invalidHref = `/plant/${encodeURIComponent(scientificName)}/`;
  assert(
    html.includes(`href="${canonicalHref}"`) && !html.includes(`href="${invalidHref}"`),
    `${source} must resolve ${scientificName} to the generated ${canonicalName} page`,
  );
}

const unresolvedScientificPlantHtml = readPublicText('meta/moth/species-0352.html');
assert(
  unresolvedScientificPlantHtml.includes('Artemisia laciniata') &&
    !unresolvedScientificPlantHtml.includes(
      `href="/plant/${encodeURIComponent('Artemisia laciniata')}/"`,
    ),
  'unresolved scientific plant names must remain visible plain text without a broken link',
);

// Structural sanity checks on the runtime data contract.
const manifest = readDistJson('assets/data-lite/manifest.json');
assert(manifest && typeof manifest === 'object', 'manifest.json must be an object');
assert(Boolean(manifest.version), 'manifest.json must declare a version');
assert(
  /^[a-f0-9]{16}$/.test(String(manifest.version)),
  'manifest.json version must be a stable content hash',
);
assert(
  manifest.counts && typeof manifest.counts === 'object',
  'manifest.json must declare dataset counts',
);

const ylistLite = readDistJson('assets/data-lite/ylist-lite.json');
assert(
  Object.keys(ylistLite?.plants || {}).length > 0,
  'ylist-lite.json must contain plant entries (plant alias/family resolution breaks otherwise)',
);
assert(
  Object.keys(ylistLite?.aliasToCanonical || {}).length > 0,
  'ylist-lite.json must contain alias mappings',
);

const mothsLite = readDistJson('assets/data-lite/moths.json');
assert(Array.isArray(mothsLite) && mothsLite.length > 0, 'moths.json must be a non-empty array');
const mothsCatalog = readDistJson('assets/data-lite/catalog/moths.json');
assert(
  Array.isArray(mothsCatalog) && mothsCatalog.length === mothsLite.length,
  'catalog/moths.json must preserve every moth list entry',
);
assert(
  mothsCatalog.every(
    (record) =>
      record?._detail === false &&
      !Object.hasOwn(record, 'hostPlantsDetailed') &&
      !Object.hasOwn(record, 'generalNotes') &&
      !Object.hasOwn(record, 'emergenceTimeDetailed'),
  ),
  'catalog records must exclude detail-only literature payloads',
);
assert(
  mothsLite.every((record) => record?._detail === true),
  'full insect partitions must be marked as detail-ready',
);
const mothsById = new Map(mothsLite.map((moth) => [moth.id, moth]));
const pinkBollworm = mothsById.get('species-1498');
assert(pinkBollworm?.scientificName === 'Pectinophora gossypiella (Saunders, 1844)', 'pink bollworm identity mismatch');
assert(/^Crocidosema plebejana\b/.test(mothsById.get('species-2315')?.scientificName || ''), 'false pink bollworm taxon merge');
const formerPinkBollwormMeta = readDistText('en/meta/moth/crocidosema-plebejana.html');
assertLegacyMetaCompatibility(formerPinkBollwormMeta, 'former pink bollworm URL');
assert(
  formerPinkBollwormMeta.includes(`window.__LEGACY_META_TARGET_PATH__ = ${JSON.stringify(buildInsectPath(pinkBollworm, 'en'))}`),
  'incorrect former pink bollworm URL target',
);
assert(/name="robots" content="noindex, follow(?:,|")/.test(formerPinkBollwormMeta), 'misassigned pink bollworm URL must stay noindex');
for (const moth of mothsLite.filter((insect) => insect.classification?.family === 'Hyblaeidae')) {
  const previousSection = getPreviousInsectSection(moth.id);
  assert(previousSection === 'butterfly', `missing former section: ${moth.id}`);
  for (const locale of ['ja', 'en']) {
    const currentPath = buildInsectPath(moth, locale);
    const oldPath = buildInsectPath({ ...moth, type: previousSection }, locale);
    const redirect = readDistText(`${decodeURIComponent(oldPath).slice(1)}index.html`);
    assert(redirect.includes('name="x-redirect-kind" content="taxonomy-merge"'), `missing redirect: ${oldPath}`);
    assert(redirect.includes(currentPath), `wrong redirect target: ${oldPath}`);
  }
}
for (const { duplicateId, canonicalId } of loadMothMergedTaxonRedirects()) {
  const canonicalMoth = mothsById.get(canonicalId);
  assert(!mothsById.has(duplicateId), `duplicate moth remains in the catalog: ${duplicateId}`);
  const { authority } = splitInsectScientificName(canonicalMoth?.scientificName);
  assert(/\d{4}\b/.test(authority), `moth authority is incomplete: ${canonicalId}`);
  const redirectPath = path.join('moth', duplicateId, 'index.html');
  assert(
    readDistText(redirectPath).includes('name="x-redirect-kind" content="taxonomy-merge"'),
    `missing moth redirect: ${redirectPath}`,
  );
  const englishRedirectPath = path.join('en', redirectPath);
  assert(
    readDistText(englishRedirectPath).includes('name="x-redirect-kind" content="taxonomy-merge"'),
    `missing English moth redirect: ${englishRedirectPath}`,
  );
}
assert(
  fs.statSync(path.join(DIST_DIR, 'assets/data-lite/catalog/moths.json')).size <
    fs.statSync(path.join(DIST_DIR, 'assets/data-lite/moths.json')).size * 0.7,
  'moth catalog must remain materially smaller than the detail partition',
);

const csvHeaderChecks = [
  { file: 'insects.csv', columns: ['insect_id'] },
  { file: 'hostplants.csv', columns: ['insect_id', 'plant_name'] },
  { file: 'general_notes.csv', columns: ['insect_id', 'note_type'] },
];
for (const { file, columns } of csvHeaderChecks) {
  const headerLine = (readDistText(file).split(/\r?\n/, 1)[0] || '').replace(/^﻿/, '');
  for (const column of columns) {
    assert(
      headerLine.includes(column),
      `${file} header must contain "${column}" (got: ${headerLine.slice(0, 120)})`,
    );
  }
}

const assetsDir = path.join(DIST_DIR, 'assets');
assert(fs.existsSync(assetsDir), 'missing dist/assets directory');

const assetFiles = fs.readdirSync(assetsDir);
assert(assetFiles.some((name) => /^index-.*\.js$/.test(name)), 'missing built JS asset in dist/assets');
assert(assetFiles.some((name) => /^index-.*\.css$/.test(name)), 'missing built CSS asset in dist/assets');

const builtJavaScript = assetFiles
  .filter((name) => name.endsWith('.js'))
  .map((name) => ({
    name,
    content: fs.readFileSync(path.join(assetsDir, name), 'utf8'),
  }));
const homeExperienceBundles = builtJavaScript.filter(({ content }) =>
  content.includes('data-explorer-heading') && content.includes('explorer-results'),
);
assert(
  homeExperienceBundles.length === 1,
  `home experience must appear in exactly one built JS asset (got: ${homeExperienceBundles.map(({ name }) => name).join(', ') || 'none'})`,
);
assert(
  homeExperienceBundles[0].content.includes('data-explorer-heading'),
  'built home experience must retain the localized accessible h1',
);
assert(
  builtJavaScript.every(({ content }) =>
    !content.includes('data-home-discovery-links') &&
    !content.includes('目的から探す') &&
    !content.includes('Browse by topic')
  ),
  'built app must keep the search hero adjacent to results without the removed discovery block',
);

const okinagusaRoutePath = path.join('plant', 'オキナグサ', 'index.html');
assert(
  fs.existsSync(path.join(DIST_DIR, okinagusaRoutePath)),
  'missing オキナグサ plant app route',
);
const okinagusaRouteHtml = readDistText(okinagusaRoutePath);
assertSiteIconLinks(okinagusaRouteHtml, okinagusaRoutePath);
assertAnalyticsLoader(okinagusaRouteHtml, okinagusaRoutePath);
assert(
  okinagusaRouteHtml.includes('window.__PLANT_ROUTE_SHELL__') &&
    okinagusaRouteHtml.includes('/assets/index-') &&
    !okinagusaRouteHtml.includes('meta-styles.css') &&
    okinagusaRouteHtml.includes('<script data-theme-bootstrap>') &&
    okinagusaRouteHtml.includes('オキナグサ'),
  'オキナグサ direct route must serve static profile content plus the Japanese SPA',
);
assert(
  !/http-equiv=["']refresh["']/i.test(okinagusaRouteHtml),
  'オキナグサ direct route must not redirect away from the app plant detail',
);
assert(
  okinagusaRouteHtml.includes('name="robots" content="index, follow') &&
    okinagusaRouteHtml.includes('rel="canonical" href="https://orau98.github.io/plant/%E3%82%AA%E3%82%AD%E3%83%8A%E3%82%B0%E3%82%B5/'),
  'オキナグサ interactive route must be the self-canonical plant profile',
);

const observationCatalog = INSECT_SECTION_CONFIGS.flatMap(({ collectionKey }) =>
  readDistJson(`assets/data-lite/catalog/${collectionKey}.json`));
for (const [plant, part, insect] of [
  ['コナラ', 'ドングリ', 'ヒロバクロサンカクモンヒメハマキ'],
  ['ケヤキ', '虫こぶ', 'ケヤキフシアブラムシ'],
  ['サクラ', '葉に潜る幼虫', 'サクラモグリチビガ'],
  ['サクラ', '葉を食べるハムシの幼虫', 'アカタデハムシ'],
]) {
  const html = readDistText(`plant/${plant}/index.html`);
  const guide = html.match(/<section[^>]*data-plant-observation-guide[\s\S]*?<\/section>/)?.[0] || '';
  assert(
    guide.includes(part) && [...guide.matchAll(/<a href="([^"]+)">([^<]+)/g)].some(([, href, label]) =>
      label.includes(insect) && fs.existsSync(path.join(DIST_DIR, siteUrlToDistRelativeFile(href)))),
    `${plant} initial HTML must link its observation example to an existing insect page`,
  );
  const guidePaths = [...guide.matchAll(/<a href="([^"]+)">/g)].map(([, href]) => href);
  const appPaths = getPlantObservationGuide(plant, observationCatalog)?.sections
    .flatMap((section) => section.insects.map((item) => buildInsectPath(item, 'ja'))) || [];
  assert(
    appPaths.length === guidePaths.length && appPaths.every((href) => guidePaths.includes(href)),
    `${plant} observation examples must match between the static page and the lightweight catalog`,
  );
  assert(!html.includes('class="manual-ad-slot"'), `${plant} initial HTML must leave ad requests to the app`);
}

const identificationProfileHtml = readPublicText('meta/plant/グスクカンアオイ.html');
assert(
  identificationProfileHtml.includes('トリガミネカンアオイは花形が似る') &&
    !identificationProfileHtml.includes('<dt>比較対象</dt>') &&
    identificationProfileHtml.includes('日本の野生植物'),
  'a profile-only plant with audited identification traits must get a source-backed static page',
);

const akagashi = readPublicText('meta/plant/アカガシ.html');
assert(
  /葉は長い楕円形[^<]+<\/p><p>ハナガガシ[^<]+<\/p>\s*<dl>\s*<dt>分布/.test(akagashi) &&
    akagashi.includes('葉の見分け方　560頁（コナラ属の検索表）') &&
    akagashi.includes('分布　562頁（アカガシの種別解説）'),
  'Akagashi must present leaf traits before distribution, with the right pages',
);

const indexableProfileName = 'アカミノルイヨウショウマ';
const indexableProfileRelativePath = `meta/plant/${indexableProfileName}.html`;
const indexableProfileHtml = readPublicText(indexableProfileRelativePath);
const indexableProfileUrl = `https://orau98.github.io/plant/${encodeURIComponent(indexableProfileName)}/`;
assert(
  hasIndexFollowRobots(indexableProfileHtml) &&
    indexableProfileHtml.includes('｜植物プロフィール｜昆虫植物図鑑</title>') &&
    indexableProfileHtml.includes('Actaea erythrocarpa') &&
    !indexableProfileHtml.includes('Actaea erythroearpa') &&
    indexableProfileHtml.includes('日本の野生植物 第1巻 p.369'),
  'a complete twice-reviewed profile-only plant must be indexable with scientific name and source',
);
assert(
  indexableProfileHtml.includes('"@type": "WebPage"') &&
    indexableProfileHtml.includes('"scientificName": "Actaea erythrocarpa"') &&
    !indexableProfileHtml.includes('"hasEcologicalInteraction"') &&
    !indexableProfileHtml.includes('0種') &&
    !indexableProfileHtml.includes('食草として重要'),
  'profile-only metadata and body must not invent empty insect interactions or food-plant claims',
);
assert(
  indexableProfileHtml.includes(`/?tab=plants&amp;q=${encodeURIComponent(indexableProfileName)}`) &&
    indexableProfileHtml.includes('図鑑でこの植物を探す'),
  'a profile-only page must continue into the matching SPA plant search',
);

const thinProfileName = 'ナガバギシギシ';
const thinProfileHtml = readPublicText(`meta/plant/${thinProfileName}.html`);
const thinProfileUrl = `https://orau98.github.io/plant/${encodeURIComponent(thinProfileName)}/`;
assert(
  !hasIndexFollowRobots(thinProfileHtml) &&
    /<meta name="robots" content="noindex, follow/.test(thinProfileHtml),
  'an identification-only thin profile must remain noindex',
);

const plantHubHtml = fs.readdirSync(path.join(PUBLIC_DIR, 'meta', 'plant'))
  .filter((file) => /^(?:index|page-\d+)\.html$/.test(file))
  .map((file) => readPublicText(path.join('meta', 'plant', file)))
  .join('\n');
const plantSitemapHtml = readDistText('sitemap-plant.xml');
const discoverySeedHtml = readDistText('search-console-discovery-seed.xml');
assert(
  plantHubHtml.includes(`>${indexableProfileName}</a>`) &&
    plantSitemapHtml.includes(indexableProfileUrl) &&
    discoverySeedHtml.includes(indexableProfileUrl),
  'an indexable profile-only plant must be linked from the hub, sitemap, and discovery seed',
);
for (const oneInsectProfileName of ['ナガバノスミレサイシン', 'ルイヨウショウマ']) {
  const oneInsectProfileUrl = `https://orau98.github.io/plant/${encodeURIComponent(oneInsectProfileName)}/`;
  assert(
    discoverySeedHtml.includes(oneInsectProfileUrl),
    `a source-reviewed profile must stay in the discovery seed even when it has one related insect: ${oneInsectProfileName}`,
  );
}
assert(
  !plantHubHtml.includes(`>${thinProfileName}</a>`) &&
    !plantSitemapHtml.includes(thinProfileUrl) &&
    !discoverySeedHtml.includes(thinProfileUrl),
  'a thin noindex profile must stay out of discovery inventories',
);

const kihadaDetail = readDistJson('assets/data-lite/plant-details.json').キハダ;
const kihadaProfileHtml = readPublicText('meta/plant/キハダ.html');
assert(
  kihadaDetail?.profile?.habit === '落葉高木' &&
    kihadaDetail?.additionalProfiles?.[0]?.sourcePlantName === 'ミヤマキハダ' &&
    kihadaDetail.additionalProfiles[0].distinguishingFeatures.includes('オオバキハダ'),
  'YList alias canonicalization must preserve the canonical and source-name profiles separately',
);
assert(
  kihadaProfileHtml.includes('「ミヤマキハダ」としての植物プロフィール') &&
    kihadaProfileHtml.includes('オオバキハダに似るが') &&
    kihadaProfileHtml.includes('日本の野生植物 第2巻 p.112'),
  'the canonical static page must render the preserved source-name profile with its own citation',
);

// 画面用の軽量版: プロフィール本文はバケットへ分離され、同じ本文が引けること
const kihadaLite = readDistJson('assets/data-lite/plant-details-lite.json').キハダ;
assert(
  Number.isInteger(kihadaLite?.profile) &&
    readDistJson(`assets/data-lite/plant-profiles/${kihadaLite.profile - 1}.json`).キハダ?.habit === '落葉高木' &&
    kihadaLite.additionalProfiles?.[0]?.sourcePlantName === 'ミヤマキハダ',
  'plant-details-lite must reference the separated profile bucket and keep additional profiles inline',
);
// 詳細ページ用の1種ずつのデータ: manifestのバケット数どおりにファイルがあること
const dataLiteManifest = readDistJson('assets/data-lite/manifest.json');
for (const { collectionKey } of INSECT_SECTION_CONFIGS) {
  const bucketCount = Number(dataLiteManifest?.speciesBuckets?.[collectionKey]) || 0;
  assert(bucketCount > 0, `manifest must declare species buckets for ${collectionKey}`);
  assert(
    fs.existsSync(path.join(DIST_DIR, 'assets', 'data-lite', 'species', collectionKey, `${bucketCount - 1}.json`)),
    `missing last species bucket for ${collectionKey}`,
  );
}

// トップの先読み（最初の48件）は本体データと同じ版でなければブラウザが使わない
const homePreview = readDistJson('assets/data-lite/catalog/home-preview.json');
assert(
  homePreview?.version === dataLiteManifest?.version &&
    Array.isArray(homePreview.records) && homePreview.records.length === 48 &&
    homePreview.total === INSECT_SECTION_CONFIGS
      .reduce((sum, { collectionKey }) => sum + (Number(dataLiteManifest.counts?.[collectionKey]) || 0), 0),
  'home-preview.json must match the manifest version and hold the first 48 insects',
);

const okinagusaEnglishRoutePath = path.join('en', 'plant', 'オキナグサ', 'index.html');
assert(
  fs.existsSync(path.join(DIST_DIR, okinagusaEnglishRoutePath)),
  'missing English オキナグサ plant app route',
);
const okinagusaEnglishRouteHtml = readDistText(okinagusaEnglishRoutePath);
assert(
  okinagusaEnglishRouteHtml.includes('window.__PLANT_ROUTE_SHELL__') &&
    okinagusaEnglishRouteHtml.includes('<html lang="en"') &&
    okinagusaEnglishRouteHtml.includes('/assets/index-') &&
    okinagusaEnglishRouteHtml.includes('オキナグサ'),
  'English オキナグサ direct route must serve static profile content plus the English SPA',
);
assert(
  !/http-equiv=["']refresh["']/i.test(okinagusaEnglishRouteHtml),
  'English オキナグサ direct route must not redirect away from the app plant detail',
);
assert(
  okinagusaEnglishRouteHtml.includes('name="robots" content="index, follow') &&
    okinagusaEnglishRouteHtml.includes('rel="canonical" href="https://orau98.github.io/en/plant/%E3%82%AA%E3%82%AD%E3%83%8A%E3%82%B0%E3%82%B5/'),
  'English オキナグサ interactive route must be the self-canonical plant profile',
);

const insectProfileSegments = [
  'moth',
  'butterfly',
  'beetle',
  'longhornbeetle',
  'barkbeetle',
  'leafbeetle',
  'aphid',
];

for (const routeDir of ['plant', 'en/plant']) {
  for (const entry of fs.readdirSync(path.join(PUBLIC_DIR, routeDir), { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const file = path.join(routeDir, entry.name, 'index.html');
    if (fs.existsSync(path.join(PUBLIC_DIR, file))) {
      assertStandardProfile(readDistText(file), 'plant', file, true);
    }
  }
}

// Species/profile discovery must use only the short canonical namespace.
// Legacy /meta/ documents stay live for inbound links, but submitting them in
// the same sitemap would keep Google's canonical choice split indefinitely.
for (const segment of [...new Set([...insectProfileSegments, 'plant'])]) {
  const sitemapHtml = readDistText(`sitemap-${segment}.xml`);
  const legacyProfilePattern = segment === 'plant'
    ? /<loc>https:\/\/orau98\.github\.io\/meta\/plant\/(?!page-\d+\.html<\/loc>)[^<]+\.html<\/loc>/u
    : new RegExp(
      `<loc>https://orau98\\.github\\.io/meta/${segment}/species-[^<]+\\.html</loc>`,
      'u',
    );
  assert(
    !legacyProfilePattern.test(sitemapHtml),
    `sitemap-${segment}.xml must not submit legacy /meta/ profile URLs`,
  );
  assert(
    sitemapHtml.includes(`<loc>https://orau98.github.io/${segment}/`),
    `sitemap-${segment}.xml must submit canonical /${segment}/ profile URLs`,
  );
}

for (const segment of insectProfileSegments) {
  const routeDir = path.join(DIST_DIR, segment);
  const routeDirectories = fs.readdirSync(routeDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory());
  assert(
    !routeDirectories.some((entry) => /%[0-9a-f]{2}/i.test(entry.name)),
    `${segment} shared routes must not keep literal percent-encoded directory names`,
  );
  const decodedRoute = routeDirectories.find((entry) => {
    if (!Array.from(entry.name).some((character) => character.codePointAt(0) > 127)) return false;
    const html = readDistText(path.join(segment, entry.name, 'index.html'));
    return html.includes('window.__INSECT_ROUTE_SHELL__');
  });
  assert(decodedRoute, `${segment} must include at least one decoded shared SPA route`);
  const decodedRouteHtml = readDistText(path.join(segment, decodedRoute.name, 'index.html'));
  assertSiteIconLinks(decodedRouteHtml, `${segment}/${decodedRoute.name}/index.html`);
  assertAnalyticsLoader(decodedRouteHtml, `${segment}/${decodedRoute.name}/index.html`);
  assert(
    decodedRouteHtml.includes('window.__INSECT_ROUTE_SHELL__') &&
      decodedRouteHtml.includes('/assets/index-') &&
      decodedRouteHtml.includes(`https://orau98.github.io/${segment}/`),
    `${segment} shared route must serve static profile content plus a self-canonical SPA`,
  );
  assert(
    !/http-equiv=["']refresh["']/i.test(decodedRouteHtml) &&
      !decodedRouteHtml.includes('window.location.replace'),
    `${segment} shared route must not redirect away from the app detail`,
  );
}

const aoAtsubaRouteHtml = readDistText(path.join('moth', 'アオアツバ', 'index.html'));
const bluebottleHtml = readDistText(path.join('butterfly', 'アオスジアゲハ', 'index.html'));
const bluebottleHostCard = elementContents(bluebottleHtml, /<[a-z]+\b[^>]*\bid="host-plants"[^>]*>/i.exec(bluebottleHtml));
assert(
  ['シロモジ', 'ポーポー', 'ホソバタブ', 'ヤブガラシ'].every(name => bluebottleHostCard.includes(name)),
  'アオスジアゲハ must show its regular host and nectar lists in the initial card',
);
assert(
  aoAtsubaRouteHtml.includes('window.__INSECT_ROUTE_SHELL__') &&
    !aoAtsubaRouteHtml.includes('meta-styles.css') &&
    aoAtsubaRouteHtml.includes('<script data-theme-bootstrap>') &&
    aoAtsubaRouteHtml.includes('翌春にも得られる') &&
    !/http-equiv=["']refresh["']/i.test(aoAtsubaRouteHtml) &&
    !aoAtsubaRouteHtml.includes('window.location.replace'),
  'アオアツバ reload route must expose static content and keep the React detail instead of redirecting to /meta/',
);

const citationCanonicalHtml = readDistText(
  path.join('moth', 'ヒメアトスカシバ', 'index.html'),
);
assert(
  citationCanonicalHtml.includes('<span class="citation-bibliography">') &&
    citationCanonicalHtml.includes('ISBN 978-4-05-405109-6') &&
    citationCanonicalHtml.includes('>購入先</a>') &&
    citationCanonicalHtml.includes('rel="sponsored nofollow noopener noreferrer"'),
  'profile references must separate full bibliography text from affiliate purchase links',
);
const citationFallbackHtml = noScriptContent(citationCanonicalHtml);
assert(
  citationFallbackHtml.includes('<span class="citation-bibliography">') &&
    citationFallbackHtml.includes('ISBN 978-4-05-405109-6'),
  'the no-JS profile must preserve complete bibliography details',
);

checkInsectRoutes(englishRouteMaps.insects);

const aphidCatalog = readDistJson('assets/data-lite/catalog/aphids.json');
const spiraeaAphid = aphidCatalog.find(({ id }) => id === 'species-21275');
assert(spiraeaAphid?.name === 'ユキヤナギアブラムシ', 'Aphis spiraecola should show its Japanese name');
assert(spiraeaAphid.alternativeNames === 'ミカンミドリアブラムシ', 'the other Japanese name must remain searchable');
for (const [id, previousName] of [
  ['species-21275', 'ユキヤナギアブラムシ (ミカンミドリアブラムシ(Aphis citricola van der Goot に対して))'],
  ['species-21296', 'species-21296'],
  ['species-21076', 'カバヒゲナガマダラアブラムシ (新称)'],
]) {
  const aphid = aphidCatalog.find((entry) => entry.id === id);
  assert(aphid, `missing aphid: ${id}`);
  for (const locale of ['ja', 'en']) {
    const previousPath = buildInsectPath({ type: 'aphid', id, name: previousName }, locale);
    const currentPath = buildInsectPath(aphid, locale);
    const redirect = readDistText(`${decodeURIComponent(previousPath).slice(1)}index.html`);
    assert(redirect.includes('name="x-redirect-kind" content="taxonomy-merge"'), `missing redirect: ${previousPath}`);
    assert(redirect.includes(currentPath), `incorrect aphid redirect: ${previousPath}`);
  }
}

const englishMothHubDir = path.join(PUBLIC_DIR, 'en', 'meta', 'moth');
const englishMothHubFiles = fs.readdirSync(englishMothHubDir)
  .filter((filename) => filename === 'index.html' || /^page-\d+\.html$/.test(filename))
  .sort();
assert(
  englishMothHubFiles.length >= 4,
  'English moth index must paginate beyond the former 1,500-link cap',
);
const englishMothHubLinks = new Set(
  englishMothHubFiles
    .flatMap((filename) => Array.from(
      readPublicText(path.join('en', 'meta', 'moth', filename))
        .matchAll(/href=["']([^"']+)["']/g),
      (match) => match[1],
    )),
);
const missingEnglishMothHubLinks = fs.readdirSync(englishMothHubDir)
  .filter((filename) => filename.endsWith('.html'))
  .filter((filename) => filename !== 'index.html' && !/^page-\d+\.html$/.test(filename))
  .filter((filename) => {
    const html = readPublicText(path.join('en', 'meta', 'moth', filename));
    if (!/name=["']robots["'] content=["']index, follow/i.test(html)) return false;
    const canonicalHref = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i)?.[1];
    return !canonicalHref || !englishMothHubLinks.has(new URL(canonicalHref).pathname);
  });
assert(
  missingEnglishMothHubLinks.length === 0,
  `English moth index leaves ${missingEnglishMothHubLinks.length} indexable profile(s) unlinked`,
);

checkButterflyHub(insectProfileSegments);

for (const localePrefix of ['', 'en']) {
  const routeRoot = path.join(DIST_DIR, ...(localePrefix ? [localePrefix, 'plant'] : ['plant']));
  for (const entry of fs.readdirSync(routeRoot, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const routeRelativePath = path.join(localePrefix, 'plant', entry.name, 'index.html');
    const routeHtml = readDistText(routeRelativePath);
    const canonicalHref = routeHtml.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)["']/i)?.[1];
    assert(canonicalHref, `${routeRelativePath} must declare a canonical target`);
    const canonicalRelativePath = siteUrlToDistRelativeFile(canonicalHref);
    const canonicalHtml = readDistText(canonicalRelativePath);
    const routeNoindex = /name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(routeHtml);
    const canonicalNoindex = /name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(canonicalHtml);
    assert(
      routeNoindex === canonicalNoindex,
      `${routeRelativePath} robots must match canonical target indexability`,
    );
  }
}

const legacyGuideChecks = [
  {
    source: path.join('guides', 'plants', 'keyaki.html'),
    target: 'https://orau98.github.io/plant/%E3%82%B1%E3%83%A4%E3%82%AD/',
  },
  {
    source: path.join('guides', 'categories', 'vegetables.html'),
    target: 'https://orau98.github.io/plant/',
  },
  {
    source: path.join('guides', 'host-plant-search.html'),
    target: 'https://orau98.github.io/plant/',
  },
  {
    source: path.join('en', 'guides', 'plants', 'fuji.html'),
    targetPrefix: 'https://orau98.github.io/en/plant/',
  },
];
for (const { source, target, targetPrefix } of legacyGuideChecks) {
  assert(fs.existsSync(path.join(DIST_DIR, source)), `missing migrated guide URL: ${source}`);
  const html = readDistText(source);
  assert(/http-equiv=["']refresh["']/i.test(html), `${source} must use an instant meta refresh`);
  assert(!/name=["']robots["'][^>]*noindex/i.test(html), `${source} migration must remain crawlable`);
  if (target) {
    assert(html.includes(`rel="canonical" href="${target}"`), `${source} canonical target mismatch`);
  } else {
    assert(html.includes(`rel="canonical" href="${targetPrefix}`), `${source} canonical target mismatch`);
  }
}

const kunugiPlantMetaHtml = readPublicText(path.join('meta', 'plant', 'クヌギ.html'));
const kunugiInsectSearchHref = '/?tab=insects&amp;q=%E3%82%AF%E3%83%8C%E3%82%AE';
assert(
  kunugiPlantMetaHtml.includes(kunugiInsectSearchHref) &&
    kunugiPlantMetaHtml.includes('この植物に関わる昆虫を見る') &&
    kunugiPlantMetaHtml.includes('関連昆虫を図鑑で見る') &&
    kunugiPlantMetaHtml.includes('data-plant-relation="collection"') &&
    kunugiPlantMetaHtml.includes('採集記録は摂食を示しません。'),
  'mixed plant profiles must link to the SPA insect results and distinguish collection from feeding',
);
assert(
  !kunugiPlantMetaHtml.includes('この植物を利用する昆虫を見る'),
  'a mixed plant profile must not label every association as plant use',
);
const inePlantMetaHtml = readPublicText(path.join('meta', 'plant', 'イネ.html'));
assert(
  inePlantMetaHtml.includes('/?tab=insects&amp;q=%E3%82%A4%E3%83%8D') &&
    inePlantMetaHtml.includes('この植物を利用する昆虫を見る') &&
    inePlantMetaHtml.includes('関連昆虫を図鑑で見る') &&
    !inePlantMetaHtml.includes('data-plant-relation="collection"'),
  'a plant profile with feeding records only must retain its precise use label and SPA search link',
);
assert(
  !kunugiPlantMetaHtml.includes('/?tab=plants&amp;q=%E3%82%AF%E3%83%8C%E3%82%AE'),
  'plant profiles must not send readers back to the same plant card search',
);

const defaultSocialJpgPath = '/images/resized/insects/Cucullia_argentea.1024.jpg';
const defaultSocialJpgFile = path.join(
  DIST_DIR,
  'images',
  'resized',
  'insects',
  'Cucullia_argentea.1024.jpg',
);
assert(
  fs.existsSync(defaultSocialJpgFile) && fs.statSync(defaultSocialJpgFile).size > 0,
  'missing retained JPEG used for default social metadata',
);
const rootHtml = readDistText('index.html');
assert(rootHtml.includes(defaultSocialJpgPath), 'root metadata must use the retained social JPEG');
if (!RESPONSIVE_IMAGES_SKIPPED) {
  assert(
    !fs.existsSync(path.join(
      DIST_DIR,
      'images',
      'resized',
      'insects',
      'Acronicta_alni.1024.jpg',
    )),
    'duplicate insect JPEG should be pruned when a WebP equivalent exists',
  );
  assert(
    fs.existsSync(path.join(
      DIST_DIR,
      'images',
      'resized',
      'insects',
      'Acronicta_alni.1024.webp',
    )),
    'legacy JPEG-only sources must receive a deployed WebP variant',
  );
}

const okinagusaImagePath = '/images/resized/plants/%E3%82%AA%E3%82%AD%E3%83%8A%E3%82%B0%E3%82%B5.1024.jpg';
const okinagusaImageFile = path.join(DIST_DIR, 'images', 'resized', 'plants', 'オキナグサ.1024.jpg');
if (!RESPONSIVE_IMAGES_SKIPPED) {
  assert(
    fs.existsSync(okinagusaImageFile) && fs.statSync(okinagusaImageFile).size > 0,
    'missing deployed オキナグサ responsive image file',
  );
}
const okinagusaMetaCandidates = [
  path.join('meta', 'plant', 'オキナグサ.html'),
  path.join('meta', 'plant', 'オキナグサ(キク科).html'),
  path.join('meta', 'plant', 'オキナグサ(キンポウゲ科).html'),
];
assert(
  okinagusaMetaCandidates.some((relativePath) => {
    const fullPath = path.join(DIST_DIR, relativePath);
    return fs.existsSync(fullPath) && readDistText(relativePath).includes(okinagusaImagePath);
  }),
  'オキナグサ static meta page must include the responsive plant image',
);

checkMergedIdRedirects(englishRouteMaps.insects);

console.log('[smoke-dist] ok');
