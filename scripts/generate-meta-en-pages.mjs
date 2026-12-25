import { splitPlantScientificTypography } from '../src/utils/plantScientificTypography.js';
import { getPreviousPlantMetaSlug, getRetainedPlantMetaSlug } from './lib/plantMetaSlugHistory.mjs';
import { formatFloraOccurrence } from '../src/utils/floraOccurrences.js';
import { getInsectSeasonText } from '../src/utils/insectDetailNotes.js';
import { formatInsectScientificNameHTML, getPreviousInsectMetaSlug, getPreviousInsectRouteNames, getReservedInsectRouteOwner, insectHeadingName, splitInsectScientificName } from '../src/utils/insectScientificName.js';
import fs from 'fs';
import { getPlantUsage, getSubstrateLabels, getPlantInsectUsage } from './lib/plantUsage.mjs';
import { hasReclassifiedNonPlantEvidence } from '../src/utils/hostResource.js';
import {
  collectionMetaLinksForInsect, collectionMetaRecordsForPlant, collectionPlantDetailsOnly, renderCollectionMetaSection,
} from './lib/collectionMeta.mjs';
import path from 'path';
import { fileURLToPath } from 'url';
import { globalJapaneseToScientificMapping } from '../src/utils/insectImageMappings.js';
import {
  buildInsectImageBaseCandidates,
  buildNormalizedEntries,
  resolveImageBaseCandidates,
} from '../src/utils/insectImageResolver.js';
import { buildPlantPath, getPreviousInsectSection, INSECT_SECTION_CONFIGS } from '../src/utils/siteTaxonomy.js';
import { buildInsectPath } from '../src/utils/insectSlug.js';
import { comparePlantImageDisplayPriority } from '../src/utils/filename.js';
import {
  cleanString,
  normalizePlantNameLite,
} from './lib/dataLiteBuilders.mjs';
import {
  buildJapaneseReferenceLabel,
  ENGLISH_NAMING_NOTICE,
  EN_SITE_NAME,
  EN_TYPE_LABELS,
  EN_TYPE_PLURALS,
  getPrimaryEnglishName,
  slugifyScientificLabel,
} from './lib/englishNaming.mjs';
import { loadMergedTaxonRedirects } from './lib/mergedTaxonRedirects.mjs';
import previousInsectMetaSlugs from './lib/previousInsectMetaSlugs.json' with { type: 'json' };
import { hasNoindexRobotsMeta } from './lib/metaPageLinks.mjs';
import { buildAnalyticsHeadTags } from './lib/analyticsHeadTags.mjs';
import { SITE_LOGO_SRC } from '../src/utils/siteBrand.js';
import { buildPlantCanonicalMaps, mergePlantEntries } from '../src/utils/plantListMerge.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function loadProductionEnv() {
  const envPath = path.join(__dirname, '../.env.production');
  if (!fs.existsSync(envPath)) return;

  fs.readFileSync(envPath, 'utf-8')
    .split(/\r?\n/)
    .forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) return;
      const separatorIndex = trimmed.indexOf('=');
      if (separatorIndex === -1) return;

      const key = trimmed.slice(0, separatorIndex).trim();
      const value = trimmed.slice(separatorIndex + 1).trim().replace(/^(['"])(.*)\1$/, '$2');
      if (key && process.env[key] === undefined) {
        process.env[key] = value;
      }
    });
}

loadProductionEnv();

const BASE_ORIGIN = process.env.BASE_ORIGIN || 'https://orau98.github.io';
const DATA_LITE_DIR = path.join(__dirname, '../public/assets/data-lite');
const PUBLIC_EN_DIR = path.join(__dirname, '../public/en');
const EN_META_DIR = path.join(PUBLIC_EN_DIR, 'meta');
const EN_META_STYLE_PATH = '/assets/meta-styles.css?v=4';
const INSECT_RESIZED_DIR = path.join(__dirname, '../public/images/resized/insects');
const PLANT_IMAGES_DIR = path.join(__dirname, '../public/images/plants');
const PUBLIC_DIR = path.join(__dirname, '../public');
const SEO_ROUTE_MAP_INSECTS_PATH = path.join(PUBLIC_DIR, 'seo-route-map.insects.json');
const SEO_ROUTE_MAP_PLANTS_PATH = path.join(PUBLIC_DIR, 'seo-route-map.plants.json');
const KAMIKIRI_AUDIT_PATH = path.join(
  __dirname,
  '../data/source_audits/japanese-longhorn-beetles-2007.csv',
);
const LEAF_BEETLE_CANONICAL_AUDIT_PATH = path.join(
  __dirname,
  '../data/source_audits/leaf-beetle-canonical-taxonomy-merge-2026-07-12.json',
);
const BUTTERFLY_CANONICAL_AUDIT_PATH = path.join(
  __dirname,
  '../data/source_audits/butterfly-canonical-taxonomy-merge-2026-07-12.json',
);
const DEFAULT_SOCIAL_IMAGE_PATH = '/images/resized/insects/Cucullia_argentea.1024.jpg';
// 写真のないページの共有画像はサイト共通の蛾の写真。その種・植物の写真と誤解させない説明にする
const DEFAULT_SOCIAL_IMAGE_ALT = 'Default image of Insects and Host Plants of Japan (Cucullia argentea)';
const EN_INDEX_PAGE_SIZE = 1000;
const ADSENSE_CLIENT = process.env.VITE_ADSENSE_CLIENT || 'ca-pub-6982051533473293';
const ADSENSE_HEAD_TAGS = `<meta name="google-adsense-account" content="${ADSENSE_CLIENT}">
  <script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}" crossorigin="anonymous"></script>`;
const GA_MEASUREMENT_ID = process.env.VITE_GA_MEASUREMENT_ID || 'G-MFEQF99G0H';
const GA_HEAD_TAGS = buildAnalyticsHeadTags(GA_MEASUREMENT_ID);

const buildLegacyInsectSlug = (displayName, insectId) => {
  const normalizedName = cleanString(displayName);
  const routeKey = normalizedName && !/[/\\?#%]/.test(normalizedName)
    ? normalizedName
    : cleanString(insectId);
  return encodeURIComponent(routeKey);
};

const routePathToOutputPath = (rootDir, routePath) => {
  const segments = String(routePath)
    .replace(/^\/+/, '')
    .split('/')
    .map((segment) => decodeURIComponent(segment));
  if (segments.some((segment) => !segment || /[/\\\0]/.test(segment))) {
    throw new Error(`unsafe route path: ${routePath}`);
  }
  return path.join(rootDir, ...segments);
};
const MANUAL_AD_SLOTS = Object.freeze({
  detail: process.env.VITE_ADSENSE_SLOT_DETAIL || '',
});
const DEFERRED_ADS_SCRIPT = MANUAL_AD_SLOTS.detail ? `<script>
    (function() {
      var loaded = false;
      function requestAds() {
        if (!document.querySelector('.adsbygoogle')) return;
        var queue = window.adsbygoogle = window.adsbygoogle || [];
        document.querySelectorAll('.adsbygoogle').forEach(function() {
          queue.push({});
        });
      }
      function loadAds() {
        if (loaded) {
          requestAds();
          return;
        }
        loaded = true;
        var script = document.createElement('script');
        script.async = true;
        script.crossOrigin = 'anonymous';
        script.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT}';
        script.onload = requestAds;
        document.head.appendChild(script);
      }
      window.addEventListener('load', function() {
        if ('requestIdleCallback' in window) {
          window.requestIdleCallback(loadAds, { timeout: 1800 });
        } else {
          window.setTimeout(loadAds, 900);
        }
      }, { once: true });
    })();
  </script>` : '';
// 食草ガイドは廃止したため、保存対象の英語静的ファイルは無し。
const PRESERVED_EN_STATIC_FILES = Object.freeze([]);

const insectResizedFiles = fs.existsSync(INSECT_RESIZED_DIR)
  ? fs.readdirSync(INSECT_RESIZED_DIR).filter((file) => file.match(/\.(320|640|1024)\.(?:jpg|webp)$/i))
  : [];
const insectResizedBaseSet = new Set(
  insectResizedFiles.map((file) => file.replace(/\.(320|640|1024)\.(?:jpg|webp)$/i, '')),
);
const insectResizedEntries = buildNormalizedEntries(insectResizedBaseSet);

const SECTION_CONFIGS = Object.freeze(
  INSECT_SECTION_CONFIGS.map((section) => ({
    type: section.type,
    routeSegment: section.routeSegment,
    singularLabel: EN_TYPE_LABELS[section.type],
    pluralLabel: EN_TYPE_PLURALS[section.type],
  })),
);

function loadJson(fileName, fallback = null) {
  const filePath = path.join(DATA_LITE_DIR, fileName);
  if (!fs.existsSync(filePath)) {
    if (fallback !== null) return fallback;
    throw new Error(`Missing JSON: ${filePath}`);
  }
  return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
}

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeAttr(value = '') {
  return escapeHtml(value);
}

function renderManualAdSlot(slotId, label = 'Advertisement') {
  if (!slotId) return '';
  return `<aside class="manual-ad-slot" aria-label="${label}" style="margin:32px 0;padding:12px;border:1px solid #dbe4ee;border-radius:12px;background:#ffffff;text-align:center">
        <div class="manual-ad-label" style="margin-bottom:8px;font-size:11px;font-weight:700;letter-spacing:.08em;color:#8a98aa">${label}</div>
        <ins class="adsbygoogle"
             style="display:block;min-height:120px"
             data-ad-client="${ADSENSE_CLIENT}"
             data-ad-slot="${escapeAttr(slotId)}"
             data-ad-format="auto"
             data-full-width-responsive="true"></ins>
      </aside>`;
}

function stripImageExtension(fileName) {
  return String(fileName || '').replace(/\.[^.]+$/i, '');
}

function buildPlantResizedImageUrl(fileName, width = 1024, format = 'jpg') {
  const baseName = stripImageExtension(fileName);
  if (!baseName) return '';
  return `/images/resized/plants/${encodeURIComponent(baseName)}.${width}.${format}`;
}

function buildPlantPictureHtml(file, altText) {
  const fileUrl = buildPlantResizedImageUrl(file);
  const fallback = escapeAttr(fileUrl);

  return `<img
                    src="${fallback}"
                    alt="${escapeAttr(altText)}"
                    loading="lazy"
                    decoding="async"
                  >`;
}

// 旧 /en/moth/ /en/plant/ 用の静的リダイレクトは廃止した（SPAルートが直接描画する）。

function decodePathSegment(segment) {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
}

function sitePathToPublicFilePath(sitePath) {
  if (!sitePath) return null;
  let pathname = '';
  try {
    pathname = new URL(sitePath, BASE_ORIGIN).pathname;
  } catch {
    return null;
  }
  const segments = pathname
    .replace(/^\//, '')
    .split('/')
    .filter(Boolean)
    .map(decodePathSegment);
  if (segments.length === 0) return path.join(PUBLIC_DIR, 'index.html');
  const filePath = path.join(PUBLIC_DIR, ...segments);
  if (pathname.endsWith('/')) return path.join(filePath, 'index.html');
  return filePath;
}

function sitePathExists(sitePath) {
  const filePath = sitePathToPublicFilePath(sitePath);
  return Boolean(filePath && fs.existsSync(filePath));
}

function buildLegacyRedirectHtml({
  lang = 'en',
  title = '',
  targetUrl = '',
  noindex = true,
  redirectKind = '',
}) {
  const safeTitle = escapeAttr(title || EN_SITE_NAME);
  const safeTargetUrl = escapeAttr(targetUrl);
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  ${noindex ? '<meta name="robots" content="noindex, follow">' : ''}
  ${redirectKind ? `<meta name="x-redirect-kind" content="${escapeAttr(redirectKind)}">` : ''}
  <title>${safeTitle}</title>
  <link rel="canonical" href="${safeTargetUrl}">
  <meta http-equiv="refresh" content="0;url=${safeTargetUrl}">
  <script>window.location.replace(${JSON.stringify(targetUrl)});</script>
</head>
<body>
  <main>
    <p>Opening the canonical page...</p>
    <p>If you are not redirected automatically, open the canonical page. <a href="${safeTargetUrl}">${safeTargetUrl}</a></p>
  </main>
</body>
</html>`;
}

function renderJsonLd(data) {
  return JSON.stringify(data, null, 2).replace(/</g, '\\u003c');
}

function formatScientificNameHTML(scientificName = '') {
  const trimmed = String(scientificName || '').trim();
  if (!trimmed) return '';
  const plantParts = splitPlantScientificTypography(trimmed);
  if (plantParts) return plantParts.map(part => part.italic ? `<em>${escapeHtml(part.text)}</em>` : escapeHtml(part.text)).join('');
  const authorMatch = trimmed.match(/^(.+?)\s*(\([^)]+\))?\s*$/);
  if (authorMatch) {
    const nameWithoutAuthor = authorMatch[1].trim();
    const authorInfo = authorMatch[2] || '';
    const gss = nameWithoutAuthor.match(/^([A-Z][a-z]+)\s+\(([A-Z][a-z]+)\)\s+([a-z-]+)(\s+.*)?$/);
    if (gss) {
      const genus = escapeHtml(gss[1]);
      const subgenus = escapeHtml(gss[2]);
      const species = escapeHtml(gss[3]);
      const extraInfo = escapeHtml((gss[4] || '').trim());
      const author = escapeHtml(authorInfo);
      return `<em>${genus}</em> (<em>${subgenus}</em>) <em>${species}</em>${extraInfo ? ` ${extraInfo}` : ''}${author ? ` ${author}` : ''}`;
    }
    const nameParts = nameWithoutAuthor.split(/\s+/);
    if (nameParts.length >= 2) {
      const binomial = escapeHtml(`${nameParts[0]} ${nameParts[1]}`);
      const extraInfo = escapeHtml(nameParts.slice(2).join(' '));
      const author = escapeHtml(authorInfo);
      return `<em>${binomial}</em>${extraInfo ? ` ${extraInfo}` : ''}${author ? ` ${author}` : ''}`;
    }
  }
  return `<em>${escapeHtml(trimmed)}</em>`;
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function createSafeFileName(value = '') {
  return String(value || '').replace(/[/\\?%*:|"<>]/g, '-').trim();
}

function writeJson(filePath, payload) {
  fs.writeFileSync(filePath, `${JSON.stringify(payload, null, 2)}\n`);
}

function readPreservedEnglishStaticFiles() {
  return PRESERVED_EN_STATIC_FILES
    .map((relativePath) => {
      const filePath = path.join(PUBLIC_EN_DIR, relativePath);
      if (!fs.existsSync(filePath)) return null;
      return {
        relativePath,
        content: fs.readFileSync(filePath, 'utf-8'),
      };
    })
    .filter(Boolean);
}

function restorePreservedEnglishStaticFiles(files = []) {
  files.forEach(({ relativePath, content }) => {
    const filePath = path.join(PUBLIC_EN_DIR, relativePath);
    ensureDir(path.dirname(filePath));
    fs.writeFileSync(filePath, content, 'utf-8');
  });
}

function buildAlternateLanguageLinks(jaPath, enPath) {
  const validJaPath = jaPath && sitePathExists(jaPath) ? jaPath : '';
  const defaultPath = validJaPath || enPath;
  return [
    validJaPath
      ? `<link rel="alternate" hreflang="ja" href="${BASE_ORIGIN}${escapeAttr(validJaPath)}">`
      : '',
    `<link rel="alternate" hreflang="en" href="${BASE_ORIGIN}${escapeAttr(enPath)}">`,
    `<link rel="alternate" hreflang="x-default" href="${BASE_ORIGIN}${escapeAttr(defaultPath)}">`,
  ].filter(Boolean).join('\n  ');
}

function resolveJapanesePlantMetaPath(canonicalName, detail) {
  const display = buildPlantDisplay(detail, canonicalName);
  const candidates = [
    canonicalName,
    display.japaneseName,
    display.familyJapanese && display.japaneseName
      ? `${display.japaneseName}(${display.familyJapanese})`
      : '',
    ...(Array.isArray(display.aliases) ? display.aliases : []),
  ]
    .map((name) => cleanString(name))
    .filter(Boolean)
    .map((name) => `/meta/plant/${encodeURIComponent(createSafeFileName(name))}.html`);

  for (const candidate of Array.from(new Set(candidates))) {
    if (sitePathExists(candidate)) return candidate;
  }
  return '';
}

function resolveJapaneseInsectMetaPath(insect, preferredRouteSegment) {
  const insectId = cleanString(insect.id);
  if (!insectId) return '';
  const routeSegments = [
    preferredRouteSegment,
    ...SECTION_CONFIGS.map((section) => section.routeSegment),
  ].filter(Boolean);
  const candidates = Array.from(new Set(routeSegments))
    .map((routeSegment) => `/meta/${routeSegment}/${encodeURIComponent(insectId)}.html`);
  for (const candidate of candidates) {
    if (sitePathExists(candidate)) return candidate;
  }
  return '';
}

function normalizedTextLength(value) {
  return String(value || '').replace(/\s+/g, '').length;
}

function buildRobotsContent(shouldIndex) {
  return `${shouldIndex ? 'index' : 'noindex'}, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1`;
}

function isGeneratedMetaPageIndexableByHref(href) {
  if (!href) return false;
  const relativePath = decodeURIComponent(String(href).replace(/^\//, ''));
  const filePath = path.join(__dirname, '../public', relativePath);
  if (!fs.existsSync(filePath)) return false;
  const html = fs.readFileSync(filePath, 'utf-8');
  return !hasNoindexRobotsMeta(html);
}

function resolveInsectImageUrl(insect) {
  if (!insect) return '';
  const japaneseName = cleanString(insect.name || insect.japaneseName);
  const mapped = japaneseName ? globalJapaneseToScientificMapping.get(japaneseName) : undefined;
  const candidates = buildInsectImageBaseCandidates(insect, mapped);
  const resolvedBases = resolveImageBaseCandidates(candidates, {
    imageNames: insectResizedBaseSet,
    normalizedEntries: insectResizedEntries,
  });
  for (const base of resolvedBases) {
    if (!insectResizedBaseSet.has(base)) continue;
    for (const width of [1024, 640, 320]) {
      for (const format of ['webp', 'jpg']) {
        const resizedPath = path.join(INSECT_RESIZED_DIR, `${base}.${width}.${format}`);
        if (fs.existsSync(resizedPath)) {
          return `/images/resized/insects/${encodeURIComponent(base)}.${width}.${format}`;
        }
      }
    }
  }
  return '';
}

function normalizeInsectFamilyLabels(insect) {
  const classification = insect?.classification || {};
  return {
    familyLatin: cleanString(classification.family || insect.familyLatin || ''),
    familyJapanese: cleanString(classification.familyJapanese || insect.familyJapanese || insect.family || ''),
  };
}

function normalizePlantDetail(plantName, plantDetails) {
  return plantDetails?.[plantName] || {
    name: plantName,
    family: '',
    familyName: '',
    familyLatin: '',
    order: '',
    orderLatin: '',
    scientificName: '',
    genus: '',
    aliases: [plantName],
  };
}

function buildPlantDisplay(detail, plantName) {
  const japaneseName = cleanString(detail?.name || plantName);
  const scientificName = cleanString(detail?.scientificName);
  const primaryName = getPrimaryEnglishName({
    scientificName,
    japaneseName,
    fallback: 'Unknown plant',
  });
  return {
    primaryName,
    scientificName,
    japaneseName,
    japaneseReference: buildJapaneseReferenceLabel(japaneseName),
    familyLatin: cleanString(detail?.familyLatin),
    familyJapanese: cleanString(detail?.familyName || detail?.family),
    orderLatin: cleanString(detail?.orderLatin),
    orderJapanese: cleanString(detail?.order),
    genus: cleanString(detail?.genus),
    aliases: Array.isArray(detail?.aliases) ? detail.aliases.filter(Boolean) : [],
  };
}

function createUniqueSlug(baseSlug, usedSlugs, fallbackPrefix) {
  let base = cleanString(baseSlug) || fallbackPrefix;
  if (!base) base = fallbackPrefix;
  let candidate = base;
  let index = 2;
  while (usedSlugs.has(candidate)) {
    candidate = `${base}-${index}`;
    index += 1;
  }
  usedSlugs.add(candidate);
  return candidate;
}

function getPlantImageFiles(plantName, plantDetail, allPlantImages) {
  if (!Array.isArray(allPlantImages) || allPlantImages.length === 0) return [];
  const baseJapanese = cleanString(plantName).split(/[（(]/)[0].trim();
  const baseScientific = slugifyScientificLabel(plantDetail?.scientificName);
  return allPlantImages.filter((file) => {
    const raw = file.replace(/\.[^.]+$/i, '');
    return raw.startsWith(baseJapanese) || (baseScientific && raw.includes(baseScientific.replace(/-/g, '_')));
  }).sort(comparePlantImageDisplayPriority);
}

function buildPlantRecordMap(hostPlantsMap, plantDetails, ylistLite, additionalPageNames = []) {
  // plantDetails はデータ構築時に別名を統合済み。古い別名索引で正規名を再写像すると、
  // チシャノキ等の有効な一覧リンクが別植物へ移り、英語ルート自体も欠落する。
  const { aliasToCanonical: detailAliases } = buildPlantCanonicalMaps(plantDetails);
  const plantPageNames = [...new Set([...Object.keys(hostPlantsMap), ...additionalPageNames])];
  const aliasToCanonical = {
    ...(ylistLite?.aliasToCanonical || {}),
    ...Object.fromEntries(detailAliases),
    ...Object.fromEntries([...Object.keys(plantDetails), ...plantPageNames].map((name) => [name, name])),
  };
  const usedSlugs = new Set();
  const plantRecords = new Map();

  plantPageNames
    .sort((a, b) => a.localeCompare(b, 'ja'))
    .forEach((plantName) => {
      const normalized = normalizePlantNameLite(plantName) || plantName;
      const canonical = aliasToCanonical[plantName] || aliasToCanonical[normalized] || normalized;
      const detail = normalizePlantDetail(canonical, plantDetails);
      const scientificSlug = slugifyScientificLabel(detail?.scientificName || canonical);
      const retainedSlug = getRetainedPlantMetaSlug(canonical);
      const fileBase = retainedSlug || scientificSlug || createSafeFileName(canonical);
      const slug = createUniqueSlug(fileBase, usedSlugs, `plant-${usedSlugs.size + 1}`);
      if (retainedSlug && slug !== retainedSlug) throw new Error(`[meta-en] retained plant metadata filename conflicts: ${canonical} -> ${retainedSlug}`);
      plantRecords.set(canonical, {
        canonicalName: canonical,
        detail,
        slug,
        href: `/en/meta/plant/${encodeURIComponent(slug)}.html`,
      });
    });

  return { plantRecords, aliasToCanonical };
}

function computeInsectRobotsContent({ hostPlantsArray, imageUrl, insect, seasonText }) {
  const hasHostPlants = hostPlantsArray.length > 0;
  const hasImage = Boolean(imageUrl);
  const hasEmergence = Boolean(seasonText);
  const hasRichNotes = normalizedTextLength(insect?.notes || insect?.remarks) >= 80;
  // Preserve the index eligibility of source-backed records that have only
  // changed role from host plant to other resource; do not broadly index
  // previously nonindexable species with historical substrate-only records.
  const hasReclassifiedResource = hasReclassifiedNonPlantEvidence(insect?.hostPlantsDetailed);
  return buildRobotsContent(hasHostPlants || hasReclassifiedResource || hasImage || hasEmergence || hasRichNotes);
}

function computePlantRobotsContent({ relatedInsects, plantImageFiles }) {
  const insectCount = Array.isArray(relatedInsects) ? relatedInsects.length : 0;
  const hasImage = Array.isArray(plantImageFiles) && plantImageFiles.length > 0;
  // 関連昆虫2種以上 or 画像あり でインデックス対象
  return buildRobotsContent(insectCount >= 2 || hasImage);
}

// 食草ガイドは廃止したため、種ページからガイドへの逆リンクは生成しない（no-op）。
const renderEnglishHostPlantGuideLinks = () => '';

function collectPlantGuideCandidateNames(canonicalName, detail = {}) {
  return Array.from(new Set([
    canonicalName,
    detail.name,
    detail.japaneseName,
    ...(Array.isArray(detail.aliases) ? detail.aliases : []),
  ].filter(Boolean)));
}

function buildPlantListItems(hostPlantsArray, plantRecords, plantDetails, aliasToCanonical) {
  return hostPlantsArray.map((plantName) => {
    const normalized = normalizePlantNameLite(plantName) || plantName;
    const canonical = aliasToCanonical[plantName] || aliasToCanonical[normalized] || normalized;
    const record = plantRecords.get(canonical);
    const detail = normalizePlantDetail(canonical, plantDetails);
    const display = buildPlantDisplay(detail, canonical);
    const href = record ? buildPlantPath(canonical, 'en') : null;
    return {
      href,
      primaryName: display.primaryName,
      scientificName: display.scientificName,
      japaneseName: display.japaneseName,
      japaneseReference: display.japaneseReference,
    };
  });
}

function buildEnglishInsectPage({
  insect,
  section,
  plantRecords,
  plantDetails,
  aliasToCanonical,
}) {
  const scientificName = cleanString(insect.scientificName);
  const { name: scientificHeading, authority } = splitInsectScientificName(scientificName);
  const japaneseName = insectHeadingName(insect.name || insect.japaneseName, scientificName);
  const primaryName = getPrimaryEnglishName({
    scientificName: scientificHeading,
    japaneseName,
    fallback: insect.id || 'Unknown species',
  });
  const hasJapaneseName = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(japaneseName);
  const japaneseReference = hasJapaneseName ? buildJapaneseReferenceLabel(japaneseName) : '';
  const familyLabels = normalizeInsectFamilyLabels(insect);
  const imageUrl = resolveInsectImageUrl(insect);
  const socialImageUrl = `${BASE_ORIGIN}${imageUrl || DEFAULT_SOCIAL_IMAGE_PATH}`;
  const socialImageAlt = imageUrl
    ? `${primaryName} photograph`
    : DEFAULT_SOCIAL_IMAGE_ALT;
  const plantUsage = getPlantUsage(insect, (value) => normalizePlantNameLite(cleanString(value)));
  const hostPlantsArray = plantUsage.hostPlants;
  const substrateLabels = getSubstrateLabels(insect, 'en');
  const flowerPlantItems = buildPlantListItems(plantUsage.flowerPlants, plantRecords, plantDetails, aliasToCanonical);
  const collectionPlantItems = collectionMetaLinksForInsect(insect, plantDetails, 'en', (item) =>
    plantRecords.has(item.canonical) ? buildPlantPath(item.canonical, 'en') : null).map((item) => ({
    ...item, sourceName: item.name,
    name: buildPlantDisplay(normalizePlantDetail(item.canonical, plantDetails), item.canonical).primaryName,
  }));
  const hostPlantItems = buildPlantListItems(
    hostPlantsArray,
    plantRecords,
    plantDetails,
    aliasToCanonical,
  );
  const japaneseMetaPath = resolveJapaneseInsectMetaPath(insect, section.routeSegment);
  const cleanInsect = { ...insect, type: section.type };
  const japanesePagePath = japaneseMetaPath ? buildInsectPath(cleanInsect, 'ja') : '';
  const englishPagePath = buildInsectPath(cleanInsect, 'en');
  const japaneseNavigationPath = japanesePagePath || '/moth/';
  const canonicalUrl = `${BASE_ORIGIN}${englishPagePath}`;
  const seasonText = getInsectSeasonText(insect);
  const description = [
    japaneseReference,
    `${primaryName} is listed here as a ${section.singularLabel.toLowerCase()} from Japan.`,
    flowerPlantItems.length > 0 ? `Adult flower visits: ${flowerPlantItems.length} plant entries, counted separately from host records.` : '',
    hostPlantItems.length > 0
      ? `Recorded host plants: ${hostPlantItems
          .slice(0, 3)
          .map((item) => item.primaryName)
          .join(', ')}${hostPlantItems.length > 3 ? ` and ${hostPlantItems.length - 3} more` : ''}.`
      : 'Host plant information is currently limited on this page.',
  ]
    .filter(Boolean)
    .join(' ');
  const robotsContent = computeInsectRobotsContent({
    // 採集のみが掲載された既存種ページも、食草と誤表示することなく以前のrobots判定を保つ。
    hostPlantsArray: [...hostPlantsArray, ...plantUsage.flowerPlants, ...(plantUsage.collectionPlants || [])],
    imageUrl, insect, seasonText,
  });
  const title = `${primaryName} | ${section.singularLabel} profile from Japan`;
  const summaryParagraphs = [
    `${primaryName} is documented here as a ${section.singularLabel.toLowerCase()} associated with plants recorded in Japan.`,
    scientificName
      ? 'The scientific name is used as the primary identifier because a stable English common name is not always available for Japanese taxa.'
      : ENGLISH_NAMING_NOTICE,
  ];
  if (familyLabels.familyLatin || familyLabels.familyJapanese) {
    summaryParagraphs.push(
      `Family: ${familyLabels.familyLatin || familyLabels.familyJapanese}${
        familyLabels.familyLatin && familyLabels.familyJapanese
          ? ` (${familyLabels.familyJapanese})`
          : ''
      }.`,
    );
  }
  if (seasonText && seasonText !== '不明') {
    summaryParagraphs.push(`Adult season in the source dataset: ${seasonText}.`);
  }
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': ['Animal', 'Species'],
    name: primaryName,
    alternateName: [japaneseName, scientificName].filter(Boolean),
    scientificName: scientificName || undefined,
    description,
    url: canonicalUrl,
    inLanguage: 'en',
    image: imageUrl ? `${BASE_ORIGIN}${imageUrl}` : undefined,
    classification: {
      '@type': 'Taxon',
      taxonRank: 'species',
      parentTaxon: familyLabels.familyLatin || familyLabels.familyJapanese
        ? {
            '@type': 'Taxon',
            name: familyLabels.familyLatin || familyLabels.familyJapanese,
            alternateName:
              familyLabels.familyLatin && familyLabels.familyJapanese
                ? familyLabels.familyJapanese
                : undefined,
            taxonRank: 'family',
          }
        : undefined,
    },
  };
  const breadcrumbData = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: EN_SITE_NAME,
        item: `${BASE_ORIGIN}/en/`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: section.pluralLabel,
        item: `${BASE_ORIGIN}/en/moth/`,
      },
      {
        '@type': 'ListItem',
        position: 3,
        name: primaryName,
        item: canonicalUrl,
      },
    ],
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="${escapeAttr(robotsContent)}">
  ${GA_HEAD_TAGS}
  <meta name="google-adsense-account" content="${ADSENSE_CLIENT}">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeAttr(description)}">
  <meta name="keywords" content="${escapeAttr([primaryName, scientificName, japaneseName, section.singularLabel, familyLabels.familyLatin || familyLabels.familyJapanese].filter(Boolean).join(', '))}">
  <link rel="canonical" href="${escapeAttr(canonicalUrl)}">
  ${buildAlternateLanguageLinks(japanesePagePath, englishPagePath)}
  <link rel="stylesheet" href="${EN_META_STYLE_PATH}">
  <meta property="og:title" content="${escapeAttr(title)}">
  <meta property="og:description" content="${escapeAttr(description)}">
  <meta property="og:type" content="article">
  <meta property="og:locale" content="en_US">
  <meta property="og:url" content="${escapeAttr(canonicalUrl)}">
  <meta property="og:image" content="${escapeAttr(socialImageUrl)}">
  <meta property="og:image:alt" content="${escapeAttr(socialImageAlt)}">
  <meta property="og:site_name" content="${escapeAttr(EN_SITE_NAME)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeAttr(title)}">
  <meta name="twitter:description" content="${escapeAttr(description)}">
  <meta name="twitter:image" content="${escapeAttr(socialImageUrl)}">
  <meta name="twitter:image:alt" content="${escapeAttr(socialImageAlt)}">
  <script type="application/ld+json">${renderJsonLd(structuredData)}</script>
  <script type="application/ld+json">${renderJsonLd(breadcrumbData)}</script>
  ${DEFERRED_ADS_SCRIPT}
</head>
<body>
  <header class="meta-site-header" role="banner">
    <div class="meta-site-header-inner">
      <a href="/en/" class="meta-site-logo" aria-label="${escapeAttr(EN_SITE_NAME)} home">
        <span class="meta-site-logo-icon" aria-hidden="true">
          <img src="${SITE_LOGO_SRC}" width="28" height="28" alt="" decoding="async">
        </span>
        <span class="meta-site-logo-text">${escapeHtml(EN_SITE_NAME)}</span>
      </a>
      <a href="${escapeAttr(japaneseNavigationPath)}" class="meta-site-header-link">Japanese page</a>
    </div>
  </header>

  <div class="meta-page">
    <nav class="breadcrumb" aria-label="breadcrumb">
      <ol>
        <li><a href="/en/">${escapeHtml(EN_SITE_NAME)}</a></li>
        <li><a href="/en/moth/">${escapeHtml(section.pluralLabel)}</a></li>
        <li aria-current="page">${escapeHtml(primaryName)}</li>
      </ol>
    </nav>

    <header class="meta-header">
      <h1>${escapeHtml(primaryName)}</h1>
      ${authority ? `<p class="sci-author">${escapeHtml(authority)}</p>` : ''}
      ${japaneseReference ? `<p class="meta-note">${escapeHtml(japaneseReference)}</p>` : ''}
      <p class="meta-note">${escapeHtml(ENGLISH_NAMING_NOTICE)}</p>
    </header>

    <main class="meta-content">
      <section class="basic-info">
        <h3>Overview</h3>
        <dl>
          ${scientificName ? `<dt>Scientific name</dt><dd>${formatInsectScientificNameHTML(scientificName)}</dd>` : ''}
          ${hasJapaneseName ? `<dt>Japanese name</dt><dd>${escapeHtml(japaneseName)}</dd>` : ''}
          <dt>Group</dt>
          <dd>${escapeHtml(section.singularLabel)}</dd>
          ${(familyLabels.familyLatin || familyLabels.familyJapanese)
            ? `<dt>Family</dt><dd>${escapeHtml(familyLabels.familyLatin || familyLabels.familyJapanese)}${
                familyLabels.familyLatin && familyLabels.familyJapanese
                  ? ` <span class="meta-note">(${escapeHtml(familyLabels.familyJapanese)})</span>`
                  : ''
              }</dd>`
            : ''}
          <dt>Recorded host plants</dt>
          <dd>${hostPlantItems.length} plant entries (including collective names)</dd>
          ${seasonText && seasonText !== '不明' ? `<dt>Adult season</dt><dd>${escapeHtml(seasonText)}</dd>` : ''}
        </dl>
      </section>

      ${imageUrl ? `
      <section class="image-section">
        <img src="${escapeAttr(imageUrl)}" alt="${escapeAttr(socialImageAlt)}" loading="eager">
        <div class="image-caption">${escapeHtml(primaryName)}</div>
      </section>` : ''}

      <section class="description">
        <h3>Summary</h3>
        ${summaryParagraphs.map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`).join('\n        ')}
      </section>

      <section class="host-plants">
        <h3>Recorded host plants</h3>
        <p>Life stage and plant part are not inferred when absent from the source. Adult flower visits are listed separately.</p>
        ${hostPlantItems.length > 0 ? `
        <ul>
          ${hostPlantItems.map((item) => `<li>
            ${item.href ? `<a href="${escapeAttr(item.href)}">${escapeHtml(item.primaryName)}</a>` : escapeHtml(item.primaryName)}
            ${item.scientificName && item.primaryName !== item.scientificName ? `<div class="insect-scientific">${formatInsectScientificNameHTML(item.scientificName)}</div>` : ''}
            ${item.japaneseReference ? `<div class="meta-note">${escapeHtml(item.japaneseReference)}</div>` : ''}
          </li>`).join('\n          ')}
        </ul>` : `
        <p>Host plant information is currently limited in the source dataset for this entry.</p>`}
      </section>

      ${flowerPlantItems.length > 0 ? `
      <section class="flower-visits">
        <h3>Adult flower visits (${flowerPlantItems.length} plant entries)</h3>
        <p>These records do not establish larval host use.</p>
        <ul>${flowerPlantItems.map((item) => `<li>${item.href ? `<a href="${escapeAttr(item.href)}">${escapeHtml(item.primaryName)}</a>` : escapeHtml(item.primaryName)}${item.japaneseReference ? ` <span class="meta-note">${escapeHtml(item.japaneseReference)}</span>` : ''}</li>`).join('')}</ul>
      </section>` : ''}
      ${renderCollectionMetaSection(collectionPlantItems, 'en', 'insect')}
      ${substrateLabels.length ? `<section>
        <h3>Other resources used</h3>
        <ul>${substrateLabels.map(label => `<li>${escapeHtml(label)}</li>`).join('')}</ul>
      </section>` : ''}
      ${renderEnglishHostPlantGuideLinks(hostPlantsArray)}

      ${cleanString(insect.notes || insect.remarks) ? `
      <section class="description">
        <h3>Original source note</h3>
        <p>${escapeHtml(cleanString(insect.notes || insect.remarks))}</p>
      </section>` : ''}
      ${renderManualAdSlot(MANUAL_AD_SLOTS.detail)}
    </main>

    <section class="navigation">
      <a href="/en/moth/" class="back-link">Browse ${escapeHtml(section.pluralLabel)}</a>
      <a href="${escapeAttr(japaneseNavigationPath)}" class="detail-link">Open Japanese page</a>
    </section>
  </div>
</body>
</html>`;
}

function buildEnglishPlantPage({
  canonicalName,
  detail,
  relatedInsects,
  plantImageFiles,
  insectEntriesById,
}) {
  const display = buildPlantDisplay(detail, canonicalName);
  const normalizeUsageName = (name) => {
    const normalized = normalizePlantNameLite(name);
    return detail.aliases?.includes(normalized) ? canonicalName : normalized;
  };
  const usageById = new Map(relatedInsects.map((insect) => [
    insect.id, getPlantInsectUsage(insect, canonicalName, normalizeUsageName),
  ]));
  const collectedIds = new Set();
  const collectionItems = relatedInsects.flatMap((insect) => {
    const records = collectionMetaRecordsForPlant(insect, canonicalName, detail, normalizeUsageName);
    if (!records.length) return [];
    collectedIds.add(insect.id);
    const entry = insectEntriesById.get(insect.id);
    const sourceName = cleanString(insect.name || insect.japaneseName);
    return [{
      name: getPrimaryEnglishName({ scientificName: insect.scientificName, japaneseName: sourceName, fallback: insect.id }),
      href: entry?.cleanHref || null, sourceName, records,
    }];
  });
  const plantUseInsects = relatedInsects.filter((insect) => {
    const usage = usageById.get(insect.id);
    return !collectedIds.has(insect.id) || usage.host || usage.flower || usage.deadLeaf;
  });
  const japaneseMetaPath = resolveJapanesePlantMetaPath(canonicalName, detail);
  const japanesePagePath = japaneseMetaPath ? buildPlantPath(canonicalName, 'ja') : '';
  const englishPagePath = buildPlantPath(canonicalName, 'en');
  const japaneseNavigationPath = japanesePagePath || '/plant/';
  const canonicalUrl = `${BASE_ORIGIN}${englishPagePath}`;
  const robotsContent = computePlantRobotsContent({ relatedInsects, plantImageFiles });
  const mainImageUrl = plantImageFiles.length > 0
    ? buildPlantResizedImageUrl(plantImageFiles[0])
    : '';
  const socialImageUrl = `${BASE_ORIGIN}${mainImageUrl || DEFAULT_SOCIAL_IMAGE_PATH}`;
  const socialImageAlt = mainImageUrl
    ? `${display.primaryName} photograph`
    : DEFAULT_SOCIAL_IMAGE_ALT;
  const floraOnly = detail.floraOccurrences?.length > 0 && relatedInsects.length === 0;
  const title = `${display.primaryName} | ${floraOnly ? 'Flora records from Japan'
    : collectionItems.length ? 'Plant profile from Japan' : 'Host plant profile from Japan'}`;
  const description = [
    display.japaneseReference,
    floraOnly ? `Flora surveys recorded ${display.primaryName} in Japan.` : `${display.primaryName} is documented here as a plant associated with ${relatedInsects.length} insect records from Japan.`,
    display.scientificName
      ? 'Scientific names are used as the primary identifier on English pages.'
      : ENGLISH_NAMING_NOTICE,
  ]
    .filter(Boolean)
    .join(' ');
  const grouped = Object.entries(
    plantUseInsects.reduce((acc, insect) => {
      const type = cleanString(insect.type) || 'moth';
      if (!acc[type]) acc[type] = [];
      acc[type].push(insect);
      return acc;
    }, {}),
  ).sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'en'));
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': ['Plant', 'Species'],
    name: display.primaryName,
    alternateName: [display.japaneseName, display.scientificName].filter(Boolean),
    description,
    url: canonicalUrl,
    image: mainImageUrl ? `${BASE_ORIGIN}${mainImageUrl}` : undefined,
    inLanguage: 'en',
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="${escapeAttr(robotsContent)}">
  ${GA_HEAD_TAGS}
  <meta name="google-adsense-account" content="${ADSENSE_CLIENT}">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeAttr(description)}">
  <meta name="keywords" content="${escapeAttr([display.primaryName, display.scientificName, display.japaneseName, display.familyLatin, display.familyJapanese, 'host plant'].filter(Boolean).join(', '))}">
  <link rel="canonical" href="${escapeAttr(canonicalUrl)}">
  ${buildAlternateLanguageLinks(japanesePagePath, englishPagePath)}
  <link rel="stylesheet" href="${EN_META_STYLE_PATH}">
  <meta property="og:title" content="${escapeAttr(title)}">
  <meta property="og:description" content="${escapeAttr(description)}">
  <meta property="og:type" content="article">
  <meta property="og:locale" content="en_US">
  <meta property="og:url" content="${escapeAttr(canonicalUrl)}">
  <meta property="og:image" content="${escapeAttr(socialImageUrl)}">
  <meta property="og:image:alt" content="${escapeAttr(socialImageAlt)}">
  <meta property="og:site_name" content="${escapeAttr(EN_SITE_NAME)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeAttr(title)}">
  <meta name="twitter:description" content="${escapeAttr(description)}">
  <meta name="twitter:image" content="${escapeAttr(socialImageUrl)}">
  <meta name="twitter:image:alt" content="${escapeAttr(socialImageAlt)}">
  <script type="application/ld+json">${renderJsonLd(structuredData)}</script>
  ${DEFERRED_ADS_SCRIPT}
</head>
<body>
  <header class="meta-site-header" role="banner">
    <div class="meta-site-header-inner">
      <a href="/en/" class="meta-site-logo" aria-label="${escapeAttr(EN_SITE_NAME)} home">
        <span class="meta-site-logo-icon" aria-hidden="true">
          <img src="${SITE_LOGO_SRC}" width="28" height="28" alt="" decoding="async">
        </span>
        <span class="meta-site-logo-text">${escapeHtml(EN_SITE_NAME)}</span>
      </a>
      <a href="${escapeAttr(japaneseNavigationPath)}" class="meta-site-header-link">Japanese page</a>
    </div>
  </header>

  <div class="meta-page">
    <nav class="breadcrumb" aria-label="breadcrumb">
      <ol>
        <li><a href="/en/">${escapeHtml(EN_SITE_NAME)}</a></li>
        <li><a href="/en/plant/">Plants</a></li>
        <li aria-current="page">${escapeHtml(display.primaryName)}</li>
      </ol>
    </nav>

    <header class="meta-header">
      <h1>${display.primaryName === display.scientificName && splitPlantScientificTypography(display.primaryName) ? formatScientificNameHTML(display.primaryName) : escapeHtml(display.primaryName)}</h1>
      ${display.scientificName && display.scientificName !== display.primaryName ? `<h2>${formatScientificNameHTML(display.scientificName)}</h2>` : ''}
      ${display.japaneseReference ? `<p class="meta-note">${escapeHtml(display.japaneseReference)}</p>` : ''}
      <p class="meta-note">${escapeHtml(ENGLISH_NAMING_NOTICE)}</p>
    </header>

    <main class="meta-content">
      <section class="basic-info">
        <h3>Overview</h3>
        <dl>
          ${display.scientificName ? `<dt>Scientific name</dt><dd>${formatScientificNameHTML(display.scientificName)}</dd>` : ''}
          ${display.japaneseName ? `<dt>Japanese name</dt><dd>${escapeHtml(display.japaneseName)}</dd>` : ''}
          ${display.familyLatin || display.familyJapanese ? `<dt>Family</dt><dd>${escapeHtml(display.familyLatin || display.familyJapanese)}${display.familyLatin && display.familyJapanese ? ` <span class="meta-note">(${escapeHtml(display.familyJapanese)})</span>` : ''}</dd>` : ''}
          ${display.orderLatin || display.orderJapanese ? `<dt>Order</dt><dd>${escapeHtml(display.orderLatin || display.orderJapanese)}${display.orderLatin && display.orderJapanese ? ` <span class="meta-note">(${escapeHtml(display.orderJapanese)})</span>` : ''}</dd>` : ''}
          ${display.genus ? `<dt>Genus</dt><dd>${escapeHtml(display.genus)}</dd>` : ''}
          <dt>Recorded insect associations</dt>
          <dd>${relatedInsects.length}</dd>
        </dl>
      </section>

      ${detail.floraOccurrences?.length ? `
      <section class="basic-info">
        <h3>Flora survey records</h3>
        <ul>${detail.floraOccurrences.map(record =>
          `<li>${escapeHtml(formatFloraOccurrence(record, 'en'))} <a href="${escapeAttr(record.url)}">${escapeHtml(record.citation)}</a>${record.supplementaryUrl ? ` <a href="${escapeAttr(record.supplementaryUrl)}">Additional source</a>` : ''}</li>`).join('')}</ul>
      </section>` : ''}

      ${plantImageFiles.length > 0 ? `
      <section class="image-gallery">
        <h3>Images</h3>
        <div class="gallery-container">
          ${plantImageFiles.slice(0, 6).map((file) => `
            <div class="gallery-item">
              <a href="${buildPlantResizedImageUrl(file)}" target="_blank" rel="noopener noreferrer">
                ${buildPlantPictureHtml(file, `${display.primaryName} photograph`)}
              </a>
            </div>`).join('')}
        </div>
      </section>` : ''}

      <section class="description">
        <h3>Summary</h3>
        <p>${escapeHtml(floraOnly ? `Published flora survey records for ${display.primaryName} are listed above.` : `${display.primaryName} is listed here as a plant associated with insect records from Japan.`)}</p>
        <p>${escapeHtml(ENGLISH_NAMING_NOTICE)}</p>
      </section>

      ${renderEnglishHostPlantGuideLinks(collectPlantGuideCandidateNames(canonicalName, detail))}

      ${grouped.length || !collectionItems.length ? `<section class="related-insects"${collectionItems.length ? ' data-plant-relation="use"' : ''}>
        <h3>Associated insects</h3>
        ${grouped.map(([type, insects]) => {
          const label = EN_TYPE_PLURALS[type] || EN_TYPE_LABELS[type] || 'Insects';
          return `<h4>${escapeHtml(label)} (${insects.length})</h4>
          <ul>
            ${insects.map((insect) => {
              const entry = insectEntriesById.get(insect.id);
              const primaryName = getPrimaryEnglishName({
                scientificName: insect.scientificName,
                japaneseName: insect.name || insect.japaneseName,
                fallback: insect.id,
              });
              const japaneseReference = buildJapaneseReferenceLabel(insect.name || insect.japaneseName);
              const href = entry ? entry.cleanHref : null;
              const usage = usageById.get(insect.id);
              const usageLabel = [usage.host && 'Host plant', usage.flower && 'Flower visits',
                usage.deadLeaf && 'Uses dead leaves'].filter(Boolean).join(' / ');
              return `<li>
                <div class="insect-name">${href ? `<a href="${escapeAttr(href)}">${escapeHtml(primaryName)}</a>` : escapeHtml(primaryName)}</div>
                ${insect.scientificName && insect.scientificName !== primaryName ? `<div class="insect-scientific">${formatInsectScientificNameHTML(insect.scientificName)}</div>` : ''}
                ${japaneseReference ? `<div class="meta-note">${escapeHtml(japaneseReference)}</div>` : ''}
                ${usageLabel ? `<div class="plant-use">${escapeHtml(usageLabel)}</div>` : ''}
              </li>`;
            }).join('\n            ')}
          </ul>`;
        }).join('\n        ')}
      </section>` : ''}
      ${renderCollectionMetaSection(collectionItems, 'en', 'plant')}
      ${renderManualAdSlot(MANUAL_AD_SLOTS.detail)}
    </main>

    <section class="navigation">
      <a href="/en/plant/" class="back-link">Browse Plants</a>
      <a href="${escapeAttr(japaneseNavigationPath)}" class="detail-link">Open Japanese page</a>
    </section>
  </div>
</body>
</html>`;
}

function buildEnglishSectionIndex(section, entries, pageNumber = 1) {
  const totalPages = Math.max(1, Math.ceil(entries.length / EN_INDEX_PAGE_SIZE));
  const currentPage = Math.min(Math.max(1, pageNumber), totalPages);
  const startIndex = (currentPage - 1) * EN_INDEX_PAGE_SIZE;
  const pageEntries = entries.slice(startIndex, startIndex + EN_INDEX_PAGE_SIZE);
  const pageLabel = currentPage > 1 ? ` (page ${currentPage} of ${totalPages})` : '';
  const listDescription = `English index for ${section.pluralLabel.toLowerCase()} pages from Japan${pageLabel}. Scientific names are used as the primary identifier when available.`;
  const indexPath = currentPage === 1
    ? `/en/meta/${section.routeSegment}/index.html`
    : `/en/meta/${section.routeSegment}/page-${currentPage}.html`;
  const canonicalUrl = `${BASE_ORIGIN}${indexPath}`;
  const pageTitle = currentPage === 1
    ? `${section.pluralLabel} | ${EN_SITE_NAME}`
    : `${section.pluralLabel} – Page ${currentPage} | ${EN_SITE_NAME}`;
  const paginationHtml = totalPages > 1
    ? `<nav aria-label="${escapeAttr(`${section.pluralLabel} index pages`)}" style="display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;justify-content:center;margin:1.25rem 0;">
        ${Array.from({ length: totalPages }, (_, index) => index + 1).map((page) => {
          const href = page === 1
            ? `/en/meta/${section.routeSegment}/index.html`
            : `/en/meta/${section.routeSegment}/page-${page}.html`;
          return page === currentPage
            ? `<strong aria-current="page" style="padding:0.4rem 0.7rem;">${page}</strong>`
            : `<a href="${escapeAttr(href)}" style="padding:0.4rem 0.7rem;">${page}</a>`;
        }).join('\n        ')}
      </nav>`
    : '';
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: pageTitle,
    description: listDescription,
    url: canonicalUrl,
    inLanguage: 'en',
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="${buildRobotsContent(true)}">
  ${GA_HEAD_TAGS}
  ${ADSENSE_HEAD_TAGS}
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeAttr(listDescription)}">
  <link rel="canonical" href="${escapeAttr(canonicalUrl)}">
  <link rel="stylesheet" href="${EN_META_STYLE_PATH}">
  <meta property="og:title" content="${escapeAttr(pageTitle)}">
  <meta property="og:description" content="${escapeAttr(listDescription)}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="en_US">
  <meta property="og:url" content="${escapeAttr(canonicalUrl)}">
  <meta property="og:site_name" content="${escapeAttr(EN_SITE_NAME)}">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="${escapeAttr(pageTitle)}">
  <meta name="twitter:description" content="${escapeAttr(listDescription)}">
  <script type="application/ld+json">${renderJsonLd(structuredData)}</script>
</head>
<body>
  <header class="meta-site-header" role="banner">
    <div class="meta-site-header-inner">
      <a href="/en/" class="meta-site-logo" aria-label="${escapeAttr(EN_SITE_NAME)} home">
        <span class="meta-site-logo-icon" aria-hidden="true">
          <img src="${SITE_LOGO_SRC}" width="28" height="28" alt="" decoding="async">
        </span>
        <span class="meta-site-logo-text">${escapeHtml(EN_SITE_NAME)}</span>
      </a>
    </div>
  </header>
  <div class="meta-page">
    <header class="meta-header">
      <h1>${escapeHtml(section.pluralLabel)}</h1>
      <p class="meta-note">${escapeHtml(ENGLISH_NAMING_NOTICE)}</p>
    </header>
    <main>
      <section style="background:var(--color-bg-card);border:1px solid var(--color-border);border-radius:var(--radius-lg);box-shadow:var(--shadow-md);padding:1rem 1.25rem 1.25rem;">
        <p>${escapeHtml(listDescription)}</p>
        ${paginationHtml}
        <ul style="list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:1rem;padding:0;margin:1rem 0 0;">
          ${pageEntries.map((entry) => `<li style="border:1px solid var(--color-border);border-radius:var(--radius-md);padding:0.9rem 1rem;">
            <a href="${escapeAttr(entry.cleanHref || entry.href)}" style="font-weight:700;display:block;margin-bottom:0.25rem;">${escapeHtml(entry.primaryName)}</a>
            ${entry.scientificName && entry.scientificName !== entry.primaryName ? `<div class="insect-scientific">${formatInsectScientificNameHTML(entry.scientificName)}</div>` : ''}
            ${entry.japaneseReference ? `<div class="meta-note">${escapeHtml(entry.japaneseReference)}</div>` : ''}
          </li>`).join('\n          ')}
        </ul>
        ${paginationHtml}
      </section>
    </main>
    <section class="navigation">
      <a href="/en/" class="back-link">English home</a>
    </section>
  </div>
</body>
</html>`;
}

function writeEnglishSectionIndexPages(section, entries) {
  const sectionDir = path.join(EN_META_DIR, section.routeSegment);
  const totalPages = Math.max(1, Math.ceil(entries.length / EN_INDEX_PAGE_SIZE));
  for (let page = 1; page <= totalPages; page += 1) {
    const filename = page === 1 ? 'index.html' : `page-${page}.html`;
    fs.writeFileSync(
      path.join(sectionDir, filename),
      buildEnglishSectionIndex(section, entries, page),
    );
  }
}

function buildEnglishHomePage(counts) {
  const description = `English entry pages for insects and host plants recorded in Japan. Scientific names are used as the main identifier to avoid assigning unstable English common names.`;
  const canonicalUrl = `${BASE_ORIGIN}/en/`;
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: EN_SITE_NAME,
    description,
    url: canonicalUrl,
    inLanguage: 'en',
  };
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="robots" content="${buildRobotsContent(true)}">
  ${GA_HEAD_TAGS}
  ${ADSENSE_HEAD_TAGS}
  <title>${escapeHtml(EN_SITE_NAME)}</title>
  <meta name="description" content="${escapeAttr(description)}">
  <link rel="canonical" href="${escapeAttr(canonicalUrl)}">
  <link rel="alternate" hreflang="ja" href="${BASE_ORIGIN}/">
  <link rel="alternate" hreflang="en" href="${canonicalUrl}">
  <link rel="alternate" hreflang="x-default" href="${BASE_ORIGIN}/">
  <link rel="stylesheet" href="${EN_META_STYLE_PATH}">
  <meta property="og:title" content="${escapeAttr(EN_SITE_NAME)}">
  <meta property="og:description" content="${escapeAttr(description)}">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="en_US">
  <meta property="og:url" content="${escapeAttr(canonicalUrl)}">
  <meta property="og:site_name" content="${escapeAttr(EN_SITE_NAME)}">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="${escapeAttr(EN_SITE_NAME)}">
  <meta name="twitter:description" content="${escapeAttr(description)}">
  <script type="application/ld+json">${renderJsonLd(structuredData)}</script>
</head>
<body>
  <header class="meta-site-header" role="banner">
    <div class="meta-site-header-inner">
      <a href="/en/" class="meta-site-logo" aria-label="${escapeAttr(EN_SITE_NAME)} home">
        <span class="meta-site-logo-icon" aria-hidden="true">
          <img src="${SITE_LOGO_SRC}" width="28" height="28" alt="" decoding="async">
        </span>
        <span class="meta-site-logo-text">${escapeHtml(EN_SITE_NAME)}</span>
      </a>
      <a href="/" class="meta-site-header-link">Japanese home</a>
    </div>
  </header>

  <div class="meta-page">
    <header class="meta-header">
      <h1>${escapeHtml(EN_SITE_NAME)}</h1>
      <p>${escapeHtml(description)}</p>
      <p class="meta-note">${escapeHtml(ENGLISH_NAMING_NOTICE)}</p>
    </header>

    <main class="meta-content">
      <section class="basic-info">
        <h3>Coverage</h3>
        <dl>
          <dt>Moths</dt><dd>${counts.moths}</dd>
          <dt>Butterflies</dt><dd>${counts.butterflies}</dd>
          <dt>Jewel beetles</dt><dd>${counts.beetles}</dd>
          <dt>Longhorn beetles</dt><dd>${counts.longhornbeetles}</dd>
          <dt>Bark beetles</dt><dd>${counts.barkbeetles}</dd>
          <dt>Leaf beetles</dt><dd>${counts.leafbeetles}</dd>
          <dt>Aphids</dt><dd>${counts.aphids}</dd>
          <dt>Host plants</dt><dd>${counts.hostPlants}</dd>
        </dl>
      </section>

      <section class="quick-links">
        <h3>Browse English pages</h3>
        <ul>
          <li><a href="/en/moth/">Insects</a></li>
          <li><a href="/en/plant/">Plants</a></li>
        </ul>
      </section>
    </main>
  </div>
</body>
</html>`;
}

async function generateEnglishMetaPages() {
  console.log('[meta-en] Generating English meta pages...');

  const allPlantImages = fs.existsSync(PLANT_IMAGES_DIR)
    ? fs.readdirSync(PLANT_IMAGES_DIR).filter((file) => /\.(jpe?g|png|gif|webp)$/i.test(file))
    : [];

  const insectsByType = {
    moth: loadJson('moths.json', []),
    butterfly: loadJson('butterflies.json', []),
    beetle: loadJson('beetles.json', []),
    longhornbeetle: loadJson('longhornbeetles.json', []),
    barkbeetle: loadJson('barkbeetles.json', []),
    leafbeetle: loadJson('leafbeetles.json', []),
    aphid: loadJson('aphids.json', []),
  };
  const recordedHostPlants = loadJson('hostplants.json', {});
  const plantDetails = loadJson('plant-details.json', {});
  const hostPlantsMap = mergePlantEntries({
    hostPlants: recordedHostPlants,
    flowerVisitPlants: loadJson('flower-visit-plants.json', {}),
    deadLeafPlants: loadJson('dead-leaf-plants.json', {}),
    // 全プロフィールを追加して既定の静的ページ母集団を拡大しない。
    plantDetails: collectionPlantDetailsOnly(plantDetails),
    maps: buildPlantCanonicalMaps(plantDetails),
  });
  const ylistLite = loadJson('ylist-lite.json', { plants: {}, aliasToCanonical: {} });
  const preservedEnglishStaticFiles = readPreservedEnglishStaticFiles();

  fs.rmSync(PUBLIC_EN_DIR, { recursive: true, force: true });
  ensureDir(EN_META_DIR);
  restorePreservedEnglishStaticFiles(preservedEnglishStaticFiles);
  Object.keys(insectsByType).forEach((type) => ensureDir(path.join(EN_META_DIR, type)));
  ensureDir(path.join(EN_META_DIR, 'plant'));
  const photoProfileNames = Object.keys(plantDetails).filter((name) =>
    plantDetails[name]?.floraOccurrences?.length || plantDetails[name]?.ambiguousAliases?.length || getPlantImageFiles(name, plantDetails[name], allPlantImages).length > 0,
  );
  const { plantRecords, aliasToCanonical } = buildPlantRecordMap(hostPlantsMap, plantDetails, ylistLite, photoProfileNames);

  const insectEntriesByType = new Map();
  const insectEntriesById = new Map();
  const insectObjectsByJapaneseName = new Map();
  const usedInsectSlugsByType = new Map(Object.keys(insectsByType).map((type) => [type, new Set()]));
  const englishInsectRouteMap = {};
  const englishPlantRouteMap = {};
  const legacyRedirects = new Map();
  const legacyPlantNoindexPaths = new Set();
  // Former URLs of previously nonindexable bark beetle records stay nonindexable.
  const legacyInsectNoindexPaths = new Set();
  const preserveNoindexInsectHistoryIds = new Set(['species-21371', 'species-4569', 'species-4654', 'species-4586', 'species-4585', 'species-4595', 'species-4656', 'species-4624', 'species-4794', 'species-4715', 'species-4604', 'species-4671', 'species-4554', 'species-4997', 'species-5033', 'species-4936', 'species-4995', 'species-4996', 'species-4820', 'species-5012', 'species-4638', 'species-4563', 'species-4577', 'species-4891', 'species-4993', 'species-4775', 'species-4776', 'species-4987', 'species-4992', 'species-5404', 'species-5009', 'species-5416', 'species-5398', 'species-5158', 'species-5162', 'species-5371', 'species-5387', 'species-5388', 'species-5417', 'species-4581', 'species-4688', 'species-5014', 'species-5016', 'species-5247', 'species-5405', 'species-5410', 'species-5413', 'species-4763', 'species-4681', 'species-4632', 'species-4660', 'species-4464', 'species-4826', 'species-4847', 'species-4691', 'species-5442', 'species-4555', 'species-4930', 'species-4833', 'species-4804', 'species-4782', 'species-4791', 'species-4720', 'species-4570', 'species-4778', 'species-5254', 'species-4880', 'species-4646', 'species-5357', 'species-0125', 'species-3468', 'species-4756', 'species-4757', 'species-5794', 'species-SC021', 'species-SC128', 'species-SC174', 'species-SC259', 'species-SC274', 'species-H494', 'species-H946', 'species-H366', 'species-H019', 'species-H192', 'species-H113', 'species-H705', 'species-2330', 'species-2312', 'species-2586', 'species-1138', 'species-2988', 'species-2358', 'species-2283', 'species-1830', 'species-SC207', 'species-SC032', 'species-SC072', 'species-22364', 'species-22415', 'species-22538', 'species-23070', 'species-22242', 'species-21893']);
  let legacyRedirectConflicts = 0;
  let legacyRedirectWriteSkips = 0;
  const queueLegacyRedirect = (routePath, targetPath, title, redirectKind = '') => {
    if (!routePath || !targetPath) return;
    const normalizedRoutePath = String(routePath).replace(/\/{2,}/g, '/');
    const targetUrl = targetPath.startsWith('http') ? targetPath : `${BASE_ORIGIN}${targetPath}`;
    const existing = legacyRedirects.get(normalizedRoutePath);
    if (existing && existing.targetUrl !== targetUrl) {
      legacyRedirectConflicts++;
      return;
    }
    if (existing && redirectKind && !existing.redirectKind) {
      legacyRedirects.set(normalizedRoutePath, { ...existing, redirectKind });
      return;
    }
    if (!existing) {
      legacyRedirects.set(normalizedRoutePath, { targetUrl, title, redirectKind });
    }
  };

  Object.entries(insectsByType).forEach(([type, insects]) => {
    const section = SECTION_CONFIGS.find((entry) => entry.type === type);
    insectEntriesByType.set(type, []);
    insects.forEach((insect) => {
      // Keep existing English metadata URLs when a scientific name is corrected.
      const scientificSlug = previousInsectMetaSlugs[insect.id] || slugifyScientificLabel(insect.scientificName);
      const slug = createUniqueSlug(
        scientificSlug || cleanString(insect.id),
        usedInsectSlugsByType.get(type),
        `${type}-${usedInsectSlugsByType.get(type).size + 1}`,
      );
      const html = buildEnglishInsectPage({
        insect,
        section,
        plantRecords,
        plantDetails,
        aliasToCanonical,
      });
      const outputPath = path.join(EN_META_DIR, type, `${slug}.html`);
      fs.writeFileSync(outputPath, html);
      const entry = {
        id: insect.id,
        type,
        href: `/en/meta/${type}/${encodeURIComponent(slug)}.html`,
        cleanHref: buildInsectPath({ ...insect, type }, 'en'),
        primaryName: getPrimaryEnglishName({
          scientificName: insect.scientificName,
          japaneseName: insect.name || insect.japaneseName,
          fallback: insect.id,
        }),
        scientificName: cleanString(insect.scientificName),
        japaneseReference: buildJapaneseReferenceLabel(insect.name || insect.japaneseName),
        japaneseRouteNames: [
          cleanString(insect.routeName || insect.name || insect.japaneseName),
          cleanString(insect.name || insect.japaneseName),
        ].filter(Boolean),
      };
      insectEntriesByType.get(type).push(entry);
      insectEntriesById.set(insect.id, entry);
      if (isGeneratedMetaPageIndexableByHref(entry.href)) {
        englishInsectRouteMap[insect.id] = entry.href;
      }
      const japaneseName = cleanString(insect.name || insect.japaneseName);
      for (const name of getPreviousInsectRouteNames(insect.id)) {
        if (entry.japaneseRouteNames.includes(name)) continue;
        queueLegacyRedirect(
          `/en/${type}/${buildLegacyInsectSlug(name, insect.id)}/index.html`,
          entry.cleanHref,
          `${entry.primaryName} | ${section.singularLabel} profile from Japan`,
          'taxonomy-merge',
        );
      }
      const previousSection = getPreviousInsectSection(insect.id);
      if (previousSection && previousSection !== type) {
        const title = `${entry.primaryName} | ${section.singularLabel} profile from Japan`;
        queueLegacyRedirect(
          `/en/meta/${previousSection}/${encodeURIComponent(scientificSlug)}.html`,
          entry.href,
          title,
          'taxonomy-merge',
        );
        for (const name of new Set([...entry.japaneseRouteNames, insect.id])) {
          queueLegacyRedirect(
            `/en/${previousSection}/${buildLegacyInsectSlug(name, insect.id)}/index.html`,
            entry.cleanHref,
            title,
            'taxonomy-merge',
          );
        }
      }
      if (japaneseName) {
        if (!insectObjectsByJapaneseName.has(japaneseName)) {
          insectObjectsByJapaneseName.set(japaneseName, []);
        }
        insectObjectsByJapaneseName.get(japaneseName).push({ ...insect, type });
        const targetPath = `/en/meta/${type}/${encodeURIComponent(slug)}.html`;
        const routeNames = new Set([
          cleanString(insect.routeName || japaneseName),
          japaneseName,
        ].filter(Boolean));
        for (const routeName of routeNames) {
          const reservedId = getReservedInsectRouteOwner(type,routeName);
          if (reservedId && reservedId !== insect.id) continue;
          queueLegacyRedirect(
            `/en/${type}/${buildLegacyInsectSlug(routeName, insect.id)}/index.html`,
            targetPath,
            `${entry.primaryName} | ${section.singularLabel} profile from Japan`,
          );
        }
      }
    });
  });

  for (const [id, entry] of insectEntriesById) {
    const oldSlug = getPreviousInsectMetaSlug(id);
    if (!oldSlug) continue;
    const previousPath = `/en/meta/${entry.type}/${oldSlug}.html`;
    if (entry.href === previousPath) continue;
    if (usedInsectSlugsByType.get(entry.type).has(oldSlug)) {
      throw new Error(`[meta-en] former scientific name URL belongs to another record: ${previousPath}`);
    }
    if (preserveNoindexInsectHistoryIds.has(id) && !isGeneratedMetaPageIndexableByHref(entry.href)) legacyInsectNoindexPaths.add(previousPath);
    queueLegacyRedirect(previousPath, entry.cleanHref, entry.primaryName, 'taxonomy-merge');
  }
  const mergedTaxonRedirects = loadMergedTaxonRedirects({
    kamikiriPath: KAMIKIRI_AUDIT_PATH,
    leafBeetlePath: LEAF_BEETLE_CANONICAL_AUDIT_PATH,
    butterflyPath: BUTTERFLY_CANONICAL_AUDIT_PATH,
  });
  // This URL was published for the pink bollworm under another species' name.
  const pinkBollworm = insectEntriesById.get('species-1498');
  const misassignedSlug = 'crocidosema-plebejana';
  const misassignedMetaPath = `/en/meta/moth/${misassignedSlug}.html`;
  if (pinkBollworm) {
    if (usedInsectSlugsByType.get(pinkBollworm.type)?.has(misassignedSlug)) {
      throw new Error(`[meta-en] misassigned insect slug conflicts: ${misassignedSlug}`);
    }
    queueLegacyRedirect(
      misassignedMetaPath,
      pinkBollworm.cleanHref,
      `${pinkBollworm.primaryName} | Moth profile from Japan`,
      'taxonomy-merge',
    );
  }
  for (const redirect of mergedTaxonRedirects) {
    const canonical = insectEntriesById.get(redirect.canonicalId);
    if (!canonical) {
      throw new Error(
        `[meta-en] merged taxon target is missing: ${redirect.duplicateId} -> ${redirect.canonicalId}`,
      );
    }
    if (insectEntriesById.has(redirect.duplicateId)) {
      throw new Error(`[meta-en] merged duplicate still has a canonical page: ${redirect.duplicateId}`);
    }
    const legacyScientificSlug = slugifyScientificLabel(redirect.legacyScientificName);
    if (!legacyScientificSlug) {
      throw new Error(`[meta-en] merged duplicate has no scientific slug: ${redirect.duplicateId}`);
    }
    const canonicalSlug = decodeURIComponent(canonical.href.split('/').at(-1).replace(/\.html$/, ''));
    if (legacyScientificSlug === canonicalSlug && !redirect.skipEnglishScientificRedirect) {
      throw new Error(
        `[meta-en] merged duplicate scientific slug equals canonical slug: ${legacyScientificSlug}`,
      );
    }
    const title = `${redirect.legacyScientificName} | ${redirect.englishTypeLabel || EN_TYPE_LABELS[canonical.type] || 'Insect'} profile from Japan`;
    if (legacyScientificSlug !== canonicalSlug) {
      if (usedInsectSlugsByType.get(canonical.type)?.has(legacyScientificSlug)) {
        throw new Error(
          `[meta-en] merged duplicate scientific slug conflicts: ${legacyScientificSlug}`,
        );
      }
      fs.writeFileSync(
        path.join(EN_META_DIR, canonical.type, `${legacyScientificSlug}.html`),
        buildLegacyRedirectHtml({
          title,
          targetUrl: `${BASE_ORIGIN}${canonical.href}`,
          noindex: false,
          redirectKind: 'taxonomy-merge',
        }),
      );
    }
    const canonicalRouteNames = new Set(canonical.japaneseRouteNames || []);
    for (const legacyName of new Set([
      redirect.legacyDisplayName,
      redirect.legacyRouteName,
      redirect.legacyJapaneseName,
      redirect.duplicateJapaneseName,
      redirect.sourceJapaneseName,
    ].filter((name) => name && !canonicalRouteNames.has(cleanString(name))))) {
      queueLegacyRedirect(
        `/en/${canonical.type}/${buildLegacyInsectSlug(legacyName, redirect.duplicateId)}/index.html`,
        canonical.cleanHref,
        title,
        'taxonomy-merge',
      );
    }
  }

  const plantEntries = [];
  Array.from(plantRecords.values())
    .sort((a, b) => a.canonicalName.localeCompare(b.canonicalName, 'ja'))
    .forEach((plantRecord) => {
      const relatedNames = hostPlantsMap[plantRecord.canonicalName] || [];
      const relatedInsects = relatedNames
        .flatMap((name) => {
          const candidates = insectObjectsByJapaneseName.get(name) || [];
          // The nominal species and its separately documented subspecies share
          // a display name, not all plant records. Resolve reserved collisions
          // using the actual per-ID plant evidence, not the display name.
          return candidates.filter((insect) => {
            if (!getReservedInsectRouteOwner(insect.type, name)) return true;
            const normalize = (value) => {
              const normalized = normalizePlantNameLite(value);
              return aliasToCanonical[normalized] || normalized;
            };
            return Object.values(getPlantInsectUsage(insect, plantRecord.canonicalName, normalize)).some(Boolean);
          });
        })
        .filter(Boolean)
        .filter((insect, index, array) => array.findIndex((candidate) => candidate.id === insect.id) === index);
      const plantImageFiles = getPlantImageFiles(
        plantRecord.canonicalName,
        plantRecord.detail,
        allPlantImages,
      );
      const html = buildEnglishPlantPage({
        canonicalName: plantRecord.canonicalName,
        detail: plantRecord.detail,
        relatedInsects,
        plantImageFiles,
        insectEntriesById,
      });
      const outputPath = path.join(EN_META_DIR, 'plant', `${plantRecord.slug}.html`);
      fs.writeFileSync(outputPath, html);
      const display = buildPlantDisplay(plantRecord.detail, plantRecord.canonicalName);
      plantEntries.push({
        href: plantRecord.href,
        cleanHref: buildPlantPath(plantRecord.canonicalName, 'en'),
        primaryName: display.primaryName,
        scientificName: display.scientificName,
        japaneseReference: display.japaneseReference,
      });
      if (isGeneratedMetaPageIndexableByHref(plantRecord.href)) {
        englishPlantRouteMap[plantRecord.canonicalName] = plantRecord.href;
      }
      queueLegacyRedirect(
        `/en/plant/${encodeURIComponent(plantRecord.canonicalName)}/index.html`,
        plantRecord.href,
        `${display.primaryName} | Plant profile from Japan`,
      );
      const previousPlantSlug = getPreviousPlantMetaSlug(plantRecord.canonicalName);
      if (previousPlantSlug && plantRecord.slug !== previousPlantSlug) {
        if ([...plantRecords.values()].some(record => record.slug === previousPlantSlug)) {
          throw new Error(`[meta-en] former plant metadata URL belongs to another record: ${previousPlantSlug}`);
        }
        const previousPath = `/en/meta/plant/${encodeURIComponent(previousPlantSlug)}.html`;
        legacyPlantNoindexPaths.add(previousPath);
        queueLegacyRedirect(
          previousPath,
          buildPlantPath(plantRecord.canonicalName, 'en'),
          `${display.primaryName} | Plant profile from Japan`,
          'taxonomy-merge',
        );
      }
    });

  const indexableInsectEntriesByType = new Map();
  SECTION_CONFIGS.forEach((section) => {
    const indexableEntries = (insectEntriesByType.get(section.type) || []).filter((entry) =>
      isGeneratedMetaPageIndexableByHref(entry.href),
    );
    indexableInsectEntriesByType.set(section.type, indexableEntries);
    writeEnglishSectionIndexPages(section, indexableEntries);
  });
  const indexablePlantEntries = plantEntries.filter((entry) =>
    isGeneratedMetaPageIndexableByHref(entry.href),
  );
  const plantSection = {
    routeSegment: 'plant',
    singularLabel: EN_TYPE_LABELS.plant,
    pluralLabel: EN_TYPE_PLURALS.plant,
  };
  writeEnglishSectionIndexPages(plantSection, indexablePlantEntries);
  legacyRedirects.forEach(({ targetUrl, title, redirectKind }, routePath) => {
    try {
      const outputPath = routePathToOutputPath(PUBLIC_DIR, routePath);
      ensureDir(path.dirname(outputPath));
      fs.writeFileSync(outputPath, buildLegacyRedirectHtml({
        title,
        targetUrl,
        noindex: routePath === misassignedMetaPath || legacyPlantNoindexPaths.has(routePath) || legacyInsectNoindexPaths.has(routePath),
        redirectKind,
      }));
    } catch (error) {
      legacyRedirectWriteSkips++;
      console.warn(`[meta-en] legacy redirect skipped: ${routePath} (${error.code || error.message})`);
    }
  });
  writeJson(
    SEO_ROUTE_MAP_INSECTS_PATH,
    Object.fromEntries(Object.entries(englishInsectRouteMap).sort(([a], [b]) => a.localeCompare(b))),
  );
  writeJson(
    SEO_ROUTE_MAP_PLANTS_PATH,
    Object.fromEntries(Object.entries(englishPlantRouteMap).sort(([a], [b]) => a.localeCompare(b, 'ja'))),
  );

  const counts = {
    moths: (indexableInsectEntriesByType.get('moth') || []).length,
    butterflies: (indexableInsectEntriesByType.get('butterfly') || []).length,
    beetles: (indexableInsectEntriesByType.get('beetle') || []).length,
    longhornbeetles: (indexableInsectEntriesByType.get('longhornbeetle') || []).length,
    barkbeetles: (indexableInsectEntriesByType.get('barkbeetle') || []).length,
    leafbeetles: (indexableInsectEntriesByType.get('leafbeetle') || []).length,
    aphids: (indexableInsectEntriesByType.get('aphid') || []).length,
    hostPlants: indexablePlantEntries.length,
  };
  fs.writeFileSync(path.join(PUBLIC_EN_DIR, 'index.html'), buildEnglishHomePage(counts));

  console.log('[meta-en] done');
  console.log(`[meta-en] moths: ${counts.moths}`);
  console.log(`[meta-en] butterflies: ${counts.butterflies}`);
  console.log(`[meta-en] beetles: ${counts.beetles}`);
  console.log(`[meta-en] longhorn beetles: ${counts.longhornbeetles}`);
  console.log(`[meta-en] bark beetles: ${counts.barkbeetles}`);
  console.log(`[meta-en] leaf beetles: ${counts.leafbeetles}`);
  console.log(`[meta-en] aphids: ${counts.aphids}`);
  console.log(`[meta-en] plants: ${counts.hostPlants}`);
  console.log(`[meta-en] legacy redirects: ${legacyRedirects.size}`);
  console.log(`[meta-en] merged taxon redirects: ${mergedTaxonRedirects.length}`);
  if (legacyRedirectConflicts > 0) {
    console.warn(`[meta-en] skipped conflicting legacy redirects: ${legacyRedirectConflicts}`);
  }
  if (legacyRedirectWriteSkips > 0) {
    console.warn(`[meta-en] skipped writing legacy redirects: ${legacyRedirectWriteSkips}`);
  }
}

export { buildEnglishInsectPage, buildEnglishPlantPage, buildPlantRecordMap, SECTION_CONFIGS };
if (process.argv[1] && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(__filename)) {
  generateEnglishMetaPages().catch((error) => {
    console.error('[meta-en] failed:', error);
    process.exitCode = 1;
  });
}
