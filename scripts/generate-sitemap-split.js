import fs from 'fs';
import { buildHtmlDirectory, directoryLabel } from './lib/htmlDirectory.mjs';
import path from 'path';
import { fileURLToPath } from 'url';
import { META_PAGE_SECTIONS } from '../src/utils/siteTaxonomy.js';
import { isIndexablePlantProfile } from './lib/dataLiteBuilders.mjs';
import { hasNoindexRobotsMeta } from './lib/metaPageLinks.mjs';
import { extractCanonicalHref } from './lib/postbuild/htmlDocument.mjs';
import {
  SITEMAP_LASTMOD_FILENAME,
  buildSitemapLastmodManifest,
  createSitemapLastmodTracker,
  loadPreviousSitemapLastmodManifest,
} from './lib/sitemapLastmod.mjs';
import { createPageRichness } from './lib/sitemapRichness.mjs';
import {
  buildRobotsTxt,
  compareDiscoverySeedUrls,
  dedupeUrls,
  newestLastmod,
  renderSitemapIndex,
  renderUrlList,
  renderUrlSet,
} from './lib/sitemapXml.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, '../public');
const DIST_DIR = path.join(__dirname, '../dist');

function formatDate(date) {
  return date.toISOString().split('T')[0];
}

function encodeFilename(filename) {
  return encodeURIComponent(filename).replace(/[!'()*]/g, (char) =>
    `%${char.charCodeAt(0).toString(16).toUpperCase()}`
  );
}

function isNonCanonicalPage(filePath) {
  try {
    const html = fs.readFileSync(filePath, 'utf-8');
    return (
      hasNoindexRobotsMeta(html) ||
      /<meta\s+name=["']x-redirect-kind["']\s+content=["']taxonomy-merge["']/i.test(html)
    );
  } catch {
    return false;
  }
}

function getCanonicalUrl(filePath, fallbackUrl, baseUrl) {
  try {
    const html = fs.readFileSync(filePath, 'utf-8');
    const href = extractCanonicalHref(html);
    if (!href) return fallbackUrl;
    const canonical = new URL(href, baseUrl);
    return canonical.origin === new URL(baseUrl).origin ? canonical.href : fallbackUrl;
  } catch {
    return fallbackUrl;
  }
}

function writePublicAndDistFile(filename, content) {
  fs.writeFileSync(path.join(PUBLIC_DIR, filename), content, 'utf-8');
  if (fs.existsSync(DIST_DIR)) {
    fs.writeFileSync(path.join(DIST_DIR, filename), content, 'utf-8');
  }
}

function addStaticPageToMain(lastmodFor, sitemaps, baseUrl, routePath, filePath, options = {}) {
  if (!fs.existsSync(filePath) || isNonCanonicalPage(filePath)) {
    return false;
  }
  const targetKey = options.targetKey || 'main';
  const loc = `${baseUrl}${routePath}`;
  sitemaps[targetKey].push({
    loc,
    lastmod: lastmodFor(loc, filePath),
    changefreq: options.changefreq || 'monthly',
    priority: options.priority || '0.6',
  });
  return true;
}

const EN_META_PAGE_SECTIONS = META_PAGE_SECTIONS.map((section) => ({
  ...section,
  key: `en-${section.key}`,
  dir: section.dir,
  title: `English ${section.title}`,
  routePrefix: `/en/meta/${section.dir}/`,
}));

// サイトマップを分割して生成
async function generateSplitSitemaps() {
  console.log('分割サイトマップ生成を開始します...');

  const baseUrl = process.env.BASE_ORIGIN || 'https://orau98.github.io';

  // --- changefreq 差別化のためのデータ読み込み ---
  const today = new Date();
  const generatedAt = formatDate(today);
  // lastmod は「そのページの内容が実際に変わった日」（scripts/lib/sitemapLastmod.mjs）。
  // 本文の指紋を前回公開時の記録（公開サイトの sitemap-lastmod.json）と比べ、
  // 同じなら前回の日付を引き継ぎ、違えば今日にする。内容が変わらないのに日付だけ
  // 進めると Google に lastmod 全体を無視されるため、日付を人工的に動かさない。
  // 充実度の差別化は changefreq（weekly/monthly）にのみ反映する。
  // SITEMAP_LASTMOD_SOURCE で記録の読み込み元（URL・ファイル・none）を変えられる。
  const previousLastmodManifest = await loadPreviousSitemapLastmodManifest({
    source: process.env.SITEMAP_LASTMOD_SOURCE ?? `${baseUrl}/${SITEMAP_LASTMOD_FILENAME}`,
    log: (message) => console.log(`[sitemap] ${message}`),
  });
  const {
    lastmodFor,
    entries: lastmodEntries,
    stats: lastmodStats,
  } = createSitemapLastmodTracker({ manifest: previousLastmodManifest, today: generatedAt });

  const { isRichInsectPage, isRichPlantPage, counts } = createPageRichness(
    path.join(__dirname, '../normalized_data'),
  );
  console.log(
    `[sitemap] hostplant entries loaded: ${counts.hostplantInsects} insect IDs, ` +
    `ecoNote IDs: ${counts.ecoNoteInsects}, plant entries: ${counts.plants}`,
  );

  // 各カテゴリごとのサイトマップを格納
  const sitemaps = {
    main: [],
    'en-main': [],
    ...Object.fromEntries(META_PAGE_SECTIONS.map(({ key }) => [key, []])),
    ...Object.fromEntries(EN_META_PAGE_SECTIONS.map(({ key }) => [key, []])),
  };
  
  const topLevelFile = path.join(__dirname, '../index.html');
  sitemaps.main.push({
    loc: `${baseUrl}/`,
    lastmod: lastmodFor(`${baseUrl}/`, topLevelFile),
    changefreq: 'weekly',
    priority: '1.0'
  });

  addStaticPageToMain(
    lastmodFor,
    sitemaps,
    baseUrl,
    '/quiz/',
    topLevelFile,
    { changefreq: 'weekly', priority: '0.8' },
  );

  addStaticPageToMain(
    lastmodFor,
    sitemaps,
    baseUrl,
    '/en/',
    path.join(PUBLIC_DIR, 'en/index.html'),
    { changefreq: 'weekly', priority: '0.9', targetKey: 'en-main' },
  );

  addStaticPageToMain(
    lastmodFor,
    sitemaps,
    baseUrl,
    '/en/quiz/',
    topLevelFile,
    { changefreq: 'weekly', priority: '0.8', targetKey: 'en-main' },
  );

  // 一覧ハブ（SPAルート）。postbuild-cleanup.mjs が dist に静的シェルを
  // 書き出すため 200 で配信される。lastmod は quiz と同じく index.html 基準。
  addStaticPageToMain(
    lastmodFor,
    sitemaps,
    baseUrl,
    '/moth/',
    topLevelFile,
    { changefreq: 'weekly', priority: '0.8' },
  );

  addStaticPageToMain(
    lastmodFor,
    sitemaps,
    baseUrl,
    '/plant/',
    topLevelFile,
    { changefreq: 'weekly', priority: '0.8' },
  );

  addStaticPageToMain(
    lastmodFor,
    sitemaps,
    baseUrl,
    '/en/moth/',
    topLevelFile,
    { changefreq: 'weekly', priority: '0.7', targetKey: 'en-main' },
  );

  addStaticPageToMain(
    lastmodFor,
    sitemaps,
    baseUrl,
    '/en/plant/',
    topLevelFile,
    { changefreq: 'weekly', priority: '0.7', targetKey: 'en-main' },
  );

  addStaticPageToMain(
    lastmodFor,
    sitemaps,
    baseUrl,
    '/sitemap.html',
    path.join(PUBLIC_DIR, 'sitemap.html'),
    { changefreq: 'monthly', priority: '0.5' },
  );

  addStaticPageToMain(
    lastmodFor,
    sitemaps,
    baseUrl,
    '/privacy.html',
    path.join(PUBLIC_DIR, 'privacy.html'),
    { changefreq: 'yearly', priority: '0.3' },
  );


  const directoryEntries = new Map(META_PAGE_SECTIONS.map(({ key }) => [key, []]));

  // 詳細ページのサイトマップURLは、静的メタページ自身が宣言するcanonicalを正とする。
  // メタHTMLは旧URLの互換入口として残し、検索エンジンには200を返す短い詳細URLを送る。
  const addMetaDirToSitemap = ({ key, dir, routePrefix, priority }) => {
    const absDir = path.join(PUBLIC_DIR, dir);
    if (!fs.existsSync(absDir)) {
      console.warn(`[sitemap] meta dir not found: ${absDir}`);
      return 0;
    }
    let files = fs
      .readdirSync(absDir)
      .filter((f) => f.endsWith('.html'))
      .sort((a, b) => a.localeCompare(b, 'en'));

    // 植物は基底名ページ（例「オニグルミ.html」）が正規ページで、
    // 科名付き（例「オニグルミ(クルミ科).html」）は noindex リダイレクトスタブ。
    // スタブは直後の非正規ページフィルタで除外されるため、ここでの特別扱いは不要。

    const preFilterCount = files.length;
    files = files.filter((file) => {
      if (file === 'index.html' || /^page-\d+\.html$/i.test(file)) return false;
      return !isNonCanonicalPage(path.join(absDir, file));
    });
    const removedNonCanonical = preFilterCount - files.length;
    if (removedNonCanonical > 0) {
      console.log(`[sitemap] ${key}: excluded noncanonical pages = ${removedNonCanonical}`);
    }

    // key から植物ページか昆虫ページかを判定（英語版は "en-plant", "en-moth" 等）
    const isPlantSection = key === 'plant' || key === 'en-plant';

    let count = 0;
    files.forEach((file) => {
      // changefreq: データが豊富なページは weekly、それ以外は monthly
      const isRich = isPlantSection
        ? isRichPlantPage(file)
        : isRichInsectPage(file.replace(/\.html$/i, ''));

      const filePath = path.join(absDir, file);
      const loc = getCanonicalUrl(
        filePath,
        `${baseUrl}${routePrefix}${encodeFilename(file)}`,
        baseUrl,
      );
      if (directoryEntries.has(key)) {
        // 元のデータ分類と公開ルートが異なる種は、正規URL側の分類へ載せる。
        const routeKey = new URL(loc).pathname.split('/')[1];
        if (!directoryEntries.has(routeKey)) throw new Error(`Unknown directory route: ${loc}`);
        directoryEntries.get(routeKey).push({ loc, label: directoryLabel(fs.readFileSync(filePath, 'utf8')) });
      }
      sitemaps[key].push({
        loc,
        lastmod: lastmodFor(loc, filePath),
        changefreq: isRich ? 'weekly' : 'monthly',
        priority,
      });
      count++;
    });
    return count;
  };

  const sectionCounts = Object.fromEntries(
    META_PAGE_SECTIONS.map((section) => [
      section.key,
      addMetaDirToSitemap({
        key: section.key,
        dir: `meta/${section.dir}`,
        routePrefix: section.routePrefix,
        priority: section.priority,
      }),
    ]),
  );
  const englishSectionCounts = Object.fromEntries(
    EN_META_PAGE_SECTIONS.map((section) => [
      section.key,
      addMetaDirToSitemap({
        key: section.key,
        dir: `en/meta/${section.dir}`,
        routePrefix: section.routePrefix,
        priority: section.priority,
      }),
    ]),
  );
  
  // 旧meta一覧はpostbuildで検索UIへ置き換わるため、名前一覧を独立したURLに残す。
  // XMLと同じフィルタ済みの集合を使い、別名・noindexを入口へ混ぜない。
  const directoryPages = buildHtmlDirectory(META_PAGE_SECTIONS.map(({ key, title }) => ({
    key, title, entries: directoryEntries.get(key),
  })));
  for (const root of [PUBLIC_DIR, DIST_DIR]) {
    if (!fs.existsSync(root)) continue;
    fs.rmSync(path.join(root, 'sitemap'), { recursive: true, force: true });
    for (const { route, html } of directoryPages) {
      const target = path.join(root, route.slice(1), 'index.html');
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, html);
    }
  }
  for (const { route } of directoryPages) {
    addStaticPageToMain(lastmodFor, sitemaps, baseUrl, route,
      path.join(PUBLIC_DIR, route.slice(1), 'index.html'),
      { changefreq: 'monthly', priority: '0.5' });
  }
  console.log(`[sitemap] HTML name directories: ${directoryPages.length} pages`);

  const takeDiscoverySeedUrls = (key, limit) =>
    (sitemaps[key] || [])
      .filter((entry) => !entry.loc.endsWith('/index.html'))
      .slice()
      .sort(compareDiscoverySeedUrls)
      .slice(0, limit);

  const plantDetailsPath = path.join(PUBLIC_DIR, 'assets/data-lite/plant-details.json');
  const plantDetailsForDiscovery = fs.existsSync(plantDetailsPath)
    ? JSON.parse(fs.readFileSync(plantDetailsPath, 'utf8'))
    : {};
  const plantProfileDiscoveryUrls = (sitemaps.plant || []).filter((entry) => {
    try {
      const filename = decodeURIComponent(path.basename(new URL(entry.loc).pathname));
      const plantName = filename.replace(/\.html$/u, '');
      const detail = plantDetailsForDiscovery[plantName];
      const profiles = [detail?.profile, ...(detail?.additionalProfiles || [])]
        .filter(Boolean);
      return profiles.some((profile) => isIndexablePlantProfile(profile, detail));
    } catch {
      return false;
    }
  });

  const buildSearchConsoleDiscoverySeed = () => dedupeUrls([
    ...sitemaps.main,
    ...sitemaps['en-main'],
    // Search Console has previously been unreliable at discovering the large
    // split sitemap inventory. Add a bounded high-value seed of canonical
    // species and plant profile URLs so the preferred routes are submitted directly too.
    ...takeDiscoverySeedUrls('moth', 500),
    ...plantProfileDiscoveryUrls,
    ...takeDiscoverySeedUrls('plant', 220),
    ...takeDiscoverySeedUrls('longhornbeetle', 120),
    ...takeDiscoverySeedUrls('barkbeetle', 100),
    ...takeDiscoverySeedUrls('butterfly', 80),
    ...takeDiscoverySeedUrls('leafbeetle', 80),
    ...takeDiscoverySeedUrls('aphid', 80),
    ...takeDiscoverySeedUrls('beetle', 60),
    ...takeDiscoverySeedUrls('en-moth', 240),
    ...takeDiscoverySeedUrls('en-plant', 180),
    ...takeDiscoverySeedUrls('en-barkbeetle', 80),
  ]);
  
  // 各サイトマップファイルを生成
  const sitemapFiles = [];
  const supplementalSitemapFiles = [];

  const renderXml = (urls) => renderUrlSet(urls, generatedAt);
  // 書き出したファイルを、サイトマップインデックスに載せる形（URLと最新の更新日）で返す
  const writeSitemapFile = (filename, urls, render) => {
    if (!Array.isArray(urls) || urls.length === 0) return null;
    writePublicAndDistFile(filename, render(urls));
    return { loc: `${baseUrl}/${filename}`, lastmod: newestLastmod(urls) };
  };

  Object.entries(sitemaps).forEach(([name, urls]) => {
    const filename = name === 'main' ? 'sitemap-main.xml' : `sitemap-${name}.xml`;
    if (urls.length > 0) {
      const generated = writeSitemapFile(filename, urls, renderXml);
      if (generated) sitemapFiles.push(generated);

      console.log(`${filename} 生成完了: ${urls.length} URLs`);
    } else {
      // urls が 0 のカテゴリは、古いサイトマップが残って誤解を招かないよう削除する
      const publicPath = path.join(PUBLIC_DIR, filename);
      if (fs.existsSync(publicPath)) {
        fs.rmSync(publicPath, { force: true });
        console.log(`${filename} を削除: URLs=0`);
      }
      fs.rmSync(path.join(DIST_DIR, filename), { force: true });
    }
  });

  const coreUrls = dedupeUrls([...sitemaps.main, ...sitemaps['en-main']]);
  const allUrls = dedupeUrls(Object.values(sitemaps).flat());

  const fullTextSitemapFile = writeSitemapFile('sitemap-all.txt', allUrls, renderUrlList);
  if (fullTextSitemapFile) {
    supplementalSitemapFiles.push(fullTextSitemapFile);
    console.log(`sitemap-all.txt 生成完了: ${allUrls.length} URLs`);
  }
  const coreSitemapFile = writeSitemapFile('sitemap-core.xml', coreUrls, renderXml);
  if (coreSitemapFile) {
    supplementalSitemapFiles.push(coreSitemapFile);
    console.log(`sitemap-core.xml 生成完了: ${coreUrls.length} URLs`);
  }

  const rootTextSitemapFile = writeSitemapFile('sitemap.txt', allUrls, renderUrlList);
  if (rootTextSitemapFile) {
    console.log(`sitemap.txt 生成完了: ${allUrls.length} URLs`);
  }

  // 分割サイトマップインデックスは、同じ内容を3つの名前で保存する。
  // sitemap_index.xml は、以前 Search Console に送信したアンダースコア表記のURLのために残す。
  const indexXml = renderSitemapIndex(sitemapFiles, generatedAt);
  for (const filename of ['sitemap.xml', 'sitemap-index.xml', 'sitemap_index.xml']) {
    writePublicAndDistFile(filename, indexXml);
  }

  // Search Console reports for this site have failed to discover the huge
  // sitemap aliases. Keep this file as a compact, high-value discovery seed;
  // the complete URL inventory remains available through sitemap.xml.
  const searchConsoleSubmitUrls = coreUrls.length > 0
    ? buildSearchConsoleDiscoverySeed()
    : [{ loc: `${baseUrl}/`, lastmod: generatedAt, changefreq: 'weekly', priority: '1.0' }];
  const searchConsoleSubmitXml = renderXml(searchConsoleSubmitUrls) + '\n';
  const searchConsoleSubmitText = renderUrlList(searchConsoleSubmitUrls);
  const searchConsoleSeedFile = {
    loc: `${baseUrl}/search-console-discovery-seed.xml`,
    lastmod: newestLastmod(searchConsoleSubmitUrls),
  };
  const searchConsoleSubmitIndexXml = renderSitemapIndex([
    searchConsoleSeedFile,
    ...sitemapFiles,
  ], generatedAt) + '\n';
  supplementalSitemapFiles.push(searchConsoleSeedFile);
  // search-console-submit.xml は過去に Search Console へ登録した実績のある
  // ファイル名のため互換として生成を継続する（内容はシード+分割サイトマップの
  // インデックス）。かつて生成していた gsc-*/google-*/search-console-sitemap.*
  // と RSS/Atom フィード（google-feed.xml/google-atom.xml）の同内容エイリアスは、
  // 重複送信で Search Console の統計を分裂させるだけのため廃止した。
  const searchConsoleFiles = {
    'search-console-discovery-seed.xml': searchConsoleSubmitXml,
    'search-console-discovery-seed.txt': searchConsoleSubmitText,
    'search-console-submit.xml': searchConsoleSubmitIndexXml,
    'search-console-submit.txt': searchConsoleSubmitText,
  };
  Object.entries(searchConsoleFiles).forEach(([filename, content]) => {
    writePublicAndDistFile(filename, content);
  });

  // 次回のビルドが「前回の記録」として読むため、指紋と日付を公開サイトに置く
  const lastmodManifest = buildSitemapLastmodManifest(lastmodEntries, generatedAt);
  writePublicAndDistFile(SITEMAP_LASTMOD_FILENAME, `${JSON.stringify(lastmodManifest)}\n`);
  console.log(
    `[sitemap] lastmod: 前回と同じ ${lastmodStats.kept} / 今日更新 ${lastmodStats.updated} / ` +
    `前回の記録なし（初回の日付） ${lastmodStats.initial}`,
  );

  writePublicAndDistFile('robots.txt', buildRobotsTxt(baseUrl));

  console.log('\nルートサイトマップ生成完了');
  console.log(`  - ${baseUrl}/sitemap.xml (sitemap index, ${sitemapFiles.length} files)`);
  console.log('分割サイトマップ:');
  console.log(`  - ${baseUrl}/sitemap-index.xml`);
  [...supplementalSitemapFiles, ...sitemapFiles].forEach(file => {
    console.log(`  - ${file.loc}`);
  });
  
  console.log('\n統計:');
  META_PAGE_SECTIONS.forEach((section) => {
    const label = section.title;
    console.log(`- ${label}（meta）: ${sectionCounts[section.key] || 0} URL`);
  });
  EN_META_PAGE_SECTIONS.forEach((section) => {
    const label = section.dir === 'plant'
      ? 'Plants'
      : `English ${section.dir}`;
    console.log(`- ${label}（en meta）: ${englishSectionCounts[section.key] || 0} URL`);
  });
  const totalUrls = Object.values(sitemaps).reduce((sum, urls) => sum + urls.length, 0);
  console.log(`- 合計: ${totalUrls} URLs`);

  // changefreq 分布の集計ログ（メタページのみ）
  const allMetaUrls = [
    ...Object.keys(sectionCounts).flatMap((k) => sitemaps[k] || []),
    ...Object.keys(englishSectionCounts).flatMap((k) => sitemaps[k] || []),
  ];
  const changefreqDist = { weekly: 0, monthly: 0 };
  for (const u of allMetaUrls) {
    if (u.changefreq === 'weekly') changefreqDist.weekly++;
    else changefreqDist.monthly++;
  }
  console.log('\nchangefreq 分布（メタページ）:');
  console.log(`  weekly（データ豊富）: ${changefreqDist.weekly} URL`);
  console.log(`  monthly: ${changefreqDist.monthly} URL`);
}

// メイン処理
await generateSplitSitemaps();
