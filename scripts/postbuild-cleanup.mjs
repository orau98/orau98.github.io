#!/usr/bin/env node
// ビルドした dist の後処理。不要ファイルの削除、404 と各画面・詳細ページのルートシェル、以前の /meta/ URL の入口、
// サイトマップ類の同期、写真の重複の整理、容量の確認をこの順に行う。部品は scripts/lib/postbuild/。
import fs from 'fs';
import path from 'path';
import { RETAINED_INSECT_JPEGS as RETAINED_INSECT_JPEG_LIST } from './lib/imageAssetConstants.mjs';
import { loadProfileRenderer } from './lib/loadProfileRenderer.mjs';
import { hasNoindexRobotsMeta } from './lib/metaPageLinks.mjs';
import { decodePathSegments, isSafeRouteSegment, readTextIfExists } from './lib/postbuild/distFiles.mjs';
import { BASE_ORIGIN } from './lib/postbuild/htmlDocument.mjs';
import { ensureInsectProfileRouteShells } from './lib/postbuild/insectProfileShells.mjs';
import { buildLegacyMetaCompatibilityShell } from './lib/postbuild/legacyMetaShell.mjs';
import { ensurePlantProfileRouteShells } from './lib/postbuild/plantProfileShells.mjs';
import { createProfilePageMarkup } from './lib/postbuild/profileMarkup.mjs';
import { ensureSpa404, ensureSpaRouteShells } from './lib/postbuild/spaRouteShells.mjs';

// Keep a small margin below GitHub Pages' 1 GiB published-site limit.
const MAX_PAGES_DIST_BYTES = 980 * 1024 * 1024;
const RETAINED_INSECT_JPEGS = new Set(RETAINED_INSECT_JPEG_LIST);
const targets = [
  // Serve only generated responsive insect images on GitHub Pages.
  path.join('dist', 'images', 'insects'),
  // Serve plant photos from responsive derivatives; full-size originals push
  // Pages artifacts over the limit without changing the visible page content.
  path.join('dist', 'images', 'plants'),
  // Development CSV snapshots should remain in the repository, not in Pages output.
  path.join('dist', 'backup'),
  path.join('dist', 'insects.csv.bak.butterfly_subfamily_fix_20260114125318'),
];

const LEGACY_META_DETAIL_ROUTE_PATTERN = /^\/(?:en\/)?(?:moth|butterfly|beetle|longhornbeetle|barkbeetle|leafbeetle|aphid|plant)\/[^/]+\/$/;

const collectHtmlFiles = (rootDir) => {
  if (!fs.existsSync(rootDir)) return [];
  const files = [];
  const stack = [rootDir];
  while (stack.length > 0) {
    const current = stack.pop();
    for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) stack.push(fullPath);
      else if (entry.isFile() && entry.name.endsWith('.html')) files.push(fullPath);
    }
  }
  return files.sort((a, b) => a.localeCompare(b, 'en'));
};

const extractCanonicalPath = (html = '') => {
  const rawHref = html.match(/<link\s+rel=["']canonical["'][^>]*href=(["'])(.*?)\1/i)?.[2];
  const href = rawHref
    ?.replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/(?:&#39;|&#x27;)/gi, "'");
  if (!href) return '';
  const url = new URL(href, BASE_ORIGIN);
  return url.origin === BASE_ORIGIN ? url.pathname : '';
};

const legacyMetaPathToFile = (pathname) => {
  const segments = decodePathSegments(pathname);
  return segments.every(isSafeRouteSegment) ? path.join('dist', ...segments) : '';
};

const resolveLegacyMetaDetailTarget = (sourceFile) => {
  let currentFile = sourceFile;
  const visited = new Set();
  for (let depth = 0; depth < 8; depth++) {
    const html = readTextIfExists(currentFile);
    const canonicalPath = extractCanonicalPath(html);
    if (LEGACY_META_DETAIL_ROUTE_PATTERN.test(canonicalPath)) return canonicalPath;
    if (!/^\/(?:en\/)?meta\//.test(canonicalPath)) return '';
    const nextFile = legacyMetaPathToFile(canonicalPath);
    if (!nextFile || visited.has(nextFile)) return '';
    visited.add(nextFile);
    currentFile = nextFile;
  }
  return '';
};

const legacyMetaHubTarget = (sourceFile) => {
  const relative = path.relative('dist', sourceFile).split(path.sep);
  const isEnglish = relative[0] === 'en';
  const sectionIndex = isEnglish ? 2 : 1;
  const section = relative[sectionIndex];
  return `/${isEnglish ? 'en/' : ''}${section === 'plant' ? 'plant' : 'moth'}/`;
};

const cleanRouteShellFile = (targetPath) => path.join('dist', ...decodePathSegments(targetPath), 'index.html');

// Keep every published /meta/ URL as a 200-compatible entry point while the
// clean URL is canonical. Visitors receive the same React shell, and the URL
// is normalized without a reload so query strings and fragments survive.
const ensureLegacyMetaCompatibilityShells = () => {
  const roots = [path.join('dist', 'meta'), path.join('dist', 'en', 'meta')];
  // This pagination URL was previously published. The current English moth
  // inventory needs only four pages, but the fifth URL remains a compatibility
  // entry so existing external links do not regress to the Pages 404 shell.
  const retiredHubAliases = [path.join('dist', 'en', 'meta', 'moth', 'page-5.html')];
  const sourceFiles = roots.flatMap(collectHtmlFiles);
  for (const aliasFile of retiredHubAliases) {
    if (!sourceFiles.includes(aliasFile)) sourceFiles.push(aliasFile);
  }
  let detailCount = 0;
  let hubCount = 0;
  let noindexCount = 0;

  for (const sourceFile of sourceFiles.sort((a, b) => a.localeCompare(b, 'en'))) {
    const sourceHtml = readTextIfExists(sourceFile);
    const basename = path.basename(sourceFile);
    const isHub = basename === 'index.html' || /^page-\d+\.html$/i.test(basename);
    const targetPath = isHub
      ? legacyMetaHubTarget(sourceFile)
      : resolveLegacyMetaDetailTarget(sourceFile);
    if (!targetPath) {
      throw new Error(`Unable to resolve clean route for ${sourceFile}`);
    }
    const targetFile = cleanRouteShellFile(targetPath);
    const cleanHtml = readTextIfExists(targetFile);
    if (!cleanHtml || !/<div\s+id=["']root["'][^>]*>/i.test(cleanHtml)) {
      throw new Error(`React route shell is missing for ${sourceFile}: ${targetFile}`);
    }
    const sourcePath = `/${path.relative('dist', sourceFile).split(path.sep).map(encodeURIComponent).join('/')}`;
    const shellHtml = buildLegacyMetaCompatibilityShell({
      cleanHtml,
      sourceHtml,
      sourcePath,
      targetPath,
    });
    fs.mkdirSync(path.dirname(sourceFile), { recursive: true });
    fs.writeFileSync(sourceFile, shellHtml, 'utf8');
    if (isHub) hubCount++;
    else detailCount++;
    if (hasNoindexRobotsMeta(sourceHtml)) noindexCount++;
  }

  console.log(`[postbuild] Synced ${detailCount} legacy meta detail compatibility shell(s).`);
  console.log(`[postbuild] Synced ${hubCount} legacy meta hub compatibility shell(s).`);
  console.log(`[postbuild] Preserved noindex on ${noindexCount} legacy meta alias shell(s).`);
};

const getDirectorySizeBytes = (dirPath) => {
  if (!fs.existsSync(dirPath)) return 0;
  let total = 0;
  const stack = [dirPath];
  while (stack.length > 0) {
    const current = stack.pop();
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile()) {
        total += fs.statSync(fullPath).size;
      }
    }
  }
  return total;
};

const formatMiB = (bytes) => `${(bytes / (1024 * 1024)).toFixed(1)} MiB`;

const pruneRedundantInsectImageVariants = () => {
  const rootDir = path.join('dist', 'images', 'resized', 'insects');
  if (!fs.existsSync(rootDir)) return;

  const removed = {
    avif: { count: 0, bytes: 0 },
    jpg: { count: 0, bytes: 0 },
  };
  const stack = [rootDir];
  while (stack.length > 0) {
    const current = stack.pop();
    const entries = fs.readdirSync(current, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(current, entry.name);
      if (entry.isDirectory()) {
        stack.push(fullPath);
      } else if (entry.isFile()) {
        const lowerName = entry.name.toLowerCase();
        const isAvif = lowerName.endsWith('.avif');
        const isRedundantJpg = lowerName.endsWith('.jpg') &&
          !RETAINED_INSECT_JPEGS.has(entry.name) &&
          fs.existsSync(fullPath.slice(0, -4) + '.webp');
        if (!isAvif && !isRedundantJpg) continue;
        const kind = isAvif ? 'avif' : 'jpg';
        removed[kind].bytes += fs.statSync(fullPath).size;
        fs.rmSync(fullPath, { force: true });
        removed[kind].count++;
      }
    }
  }
  console.log(
    `[postbuild] Removed ${removed.avif.count} unused insect AVIF variant(s) (${formatMiB(removed.avif.bytes)}).`,
  );
  console.log(
    `[postbuild] Removed ${removed.jpg.count} duplicate insect JPEG fallback(s) with WebP equivalents (${formatMiB(removed.jpg.bytes)}).`,
  );
};

const assertPagesSizeBudget = () => {
  const distDir = path.join('dist');
  const sizeBytes = getDirectorySizeBytes(distDir);
  console.log(`[postbuild] dist size after cleanup: ${formatMiB(sizeBytes)}`);
  if (sizeBytes > MAX_PAGES_DIST_BYTES) {
    const responsiveImagesSkipped = /^(?:1|true)$/i.test(
      String(process.env.SKIP_RESPONSIVE_IMAGES || ''),
    );
    if (responsiveImagesSkipped) {
      console.warn(
        `[postbuild] Size budget is advisory because responsive image generation was skipped: ${formatMiB(sizeBytes)} > ${formatMiB(MAX_PAGES_DIST_BYTES)}. The deploy workflow must enforce the budget after generating WebP variants.`,
      );
      return;
    }
    throw new Error(
      `dist is still too large for GitHub Pages safety budget: ${formatMiB(sizeBytes)} > ${formatMiB(MAX_PAGES_DIST_BYTES)}.`,
    );
  }
};

// deploy.yml intentionally regenerates discovery files after Vite has copied
// public/ into dist/. Refresh those top-level artifacts here so Pages receives
// the new sitemap/robots outputs rather than the versions from checkout time.
const syncGeneratedDiscoveryArtifacts = () => {
  const publicDir = path.join('public');
  const distDir = path.join('dist');
  if (!fs.existsSync(publicDir) || !fs.existsSync(distDir)) return;

  const discoveryPattern = /^(?:robots\.txt|opensearch\.xml|sitemap(?:[_-].+)?\.(?:xml|txt|html)|search-console-.+\.(?:xml|txt)|google-.+\.(?:xml|txt)|gsc-.+\.(?:xml|txt))$/i;
  let copied = 0;
  for (const entry of fs.readdirSync(publicDir, { withFileTypes: true })) {
    if (!entry.isFile() || !discoveryPattern.test(entry.name)) continue;
    fs.copyFileSync(path.join(publicDir, entry.name), path.join(distDir, entry.name));
    copied++;
  }
  console.log(`[postbuild] Synced ${copied} generated discovery artifact(s).`);
};

for (const p of targets) {
  try {
    if (fs.existsSync(p)) {
      const stat = fs.statSync(p);
      if (stat.isDirectory()) {
        fs.rmSync(p, { recursive: true, force: true });
        console.log('[postbuild] Removed dir:', p);
      } else {
        fs.rmSync(p, { force: true });
        console.log('[postbuild] Removed file:', p);
      }
    }
  } catch (e) {
    console.warn('[postbuild] Warning removing', p, e?.message || e);
  }
}

ensureSpa404();
ensureSpaRouteShells();
const profileRenderer = await loadProfileRenderer();
try {
  const pageMarkup = createProfilePageMarkup(profileRenderer);
  ensureInsectProfileRouteShells(pageMarkup);
  ensurePlantProfileRouteShells(pageMarkup);
  pageMarkup.writeAssets();
} finally {
  profileRenderer.dispose();
}
ensureLegacyMetaCompatibilityShells();
syncGeneratedDiscoveryArtifacts();
pruneRedundantInsectImageVariants();
assertPagesSizeBudget();
