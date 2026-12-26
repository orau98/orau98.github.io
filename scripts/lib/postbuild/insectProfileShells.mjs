// 昆虫の詳細ページ（/moth/オオミズアオ/ など）のルートシェル。
import fs from 'fs';
import path from 'path';
import { getReservedInsectRouteOwner } from '../../../src/utils/insectScientificName.js';
import { EN_SITE_NAME } from '../englishNaming.mjs';
import { decodePathSegments, decodeRouteSegment, isSafeRouteSegment, readTextIfExists } from './distFiles.mjs';
import {
  BASE_ORIGIN,
  SPA_ROUTE_INDEX_ROBOTS,
  SPA_ROUTE_NOINDEX_ROBOTS,
  escapeHtmlAttr,
  escapeHtmlText,
  extractCanonicalHref,
  renderJsonLdScript,
} from './htmlDocument.mjs';
import {
  extractAnalyticsLoaderScript,
  extractSiteIconTags,
  extractSpaAssetTags,
  extractThemeBootstrap,
} from './indexHtmlTags.mjs';
import { compactProfileDocument, extractProfileHead } from './profileMarkup.mjs';
import { readCanonicalProfile, readGeneratedProfile } from './profileSources.mjs';

const INSECT_PROFILE_ROUTE_SHELL_MARKER = 'window.__INSECT_ROUTE_SHELL__';

// この順にページを作る。順番でクラス名の別名が決まる（createProfilePageMarkup）ため、画面側の表
// （siteTaxonomy）を並べ替えても全ページの HTML が変わらないように、ここで固定する。
const INSECT_PROFILE_ROUTE_SEGMENTS = [
  'moth',
  'butterfly',
  'beetle',
  'longhornbeetle',
  'barkbeetle',
  'leafbeetle',
  'aphid',
];

const INSECT_PROFILE_COLLECTION_KEYS = {
  moth: 'moths',
  butterfly: 'butterflies',
  beetle: 'beetles',
  longhornbeetle: 'longhornbeetles',
  barkbeetle: 'barkbeetles',
  leafbeetle: 'leafbeetles',
  aphid: 'aphids',
};

// 種の静的ページ（メタページ）が宣言する正規URL。同じ言語の昆虫詳細URLのときだけ使う。
const resolveInsectProfileCanonicalUrl = (profileHtml, locale) => {
  const declared = extractCanonicalHref(profileHtml);
  if (!declared) return '';
  let url;
  try {
    url = new URL(declared, BASE_ORIGIN);
  } catch {
    return '';
  }
  if (url.origin !== BASE_ORIGIN) return '';
  const localePrefix = locale === 'en' ? '/en' : '';
  const routePattern = new RegExp(
    `^${localePrefix}/(?:${INSECT_PROFILE_ROUTE_SEGMENTS.join('|')})/[^/]+/$`,
  );
  return routePattern.test(url.pathname) ? url.href : '';
};

const buildInsectProfileRouteShell = ({
  indexHtml,
  routeName,
  routeSegment,
  locale,
  canonicalIndexable,
  profileHtml,
  pageMarkup,
}) => {
  const isEnglish = locale === 'en';
  const siteName = isEnglish ? EN_SITE_NAME : '昆虫植物図鑑';
  const profileHead = extractProfileHead(profileHtml);
  const fallbackTitle = isEnglish
    ? `${routeName} | Insect profile | ${siteName}`
    : `${routeName} | 昆虫詳細 - ${siteName}`;
  const fallbackDescription = isEnglish
    ? `Interactive insect profile for ${routeName}, including host plants, adult season, photographs, and ecological links.`
    : `${routeName}の食草・食樹、発生時期、写真、生態情報、植物との関係を表示する昆虫詳細ページ。`;
  const title = profileHead.title || fallbackTitle;
  const description = profileHead.description || fallbackDescription;
  const canonicalPath = `/${isEnglish ? 'en/' : ''}${routeSegment}/${encodeURIComponent(routeName)}/`;
  // 別名やID違いのURL（同じ種への別の入口）は、その種の静的ページが宣言する正規URLを
  // canonical にする。自分自身を canonical にすると、同じ内容のページが2つの正規URLを持つ。
  const canonicalUrl = resolveInsectProfileCanonicalUrl(profileHtml, locale)
    || new URL(canonicalPath, BASE_ORIGIN).href;
  const robotsContent = canonicalIndexable ? SPA_ROUTE_INDEX_ROBOTS : SPA_ROUTE_NOINDEX_ROBOTS;
  const assetTags = pageMarkup.assetTags(extractSpaAssetTags(indexHtml));
  if (!assetTags) {
    throw new Error('SPA asset tags are missing from dist/index.html');
  }
  const siteIconTags = extractSiteIconTags(indexHtml);
  if (!siteIconTags) {
    throw new Error('Site icon tags are missing from dist/index.html');
  }
  const analyticsScript = extractAnalyticsLoaderScript(indexHtml);
  if (!analyticsScript) {
    throw new Error('Analytics loader script is missing from dist/index.html');
  }
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: title,
    description,
    url: canonicalUrl,
    inLanguage: locale,
    isPartOf: {
      '@type': 'WebSite',
      name: siteName,
      url: `${BASE_ORIGIN}${isEnglish ? '/en/' : '/'}`,
    },
  };

  return compactProfileDocument(`<!doctype html>
<html lang="${escapeHtmlAttr(locale)}">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
${extractThemeBootstrap(indexHtml)}
${siteIconTags}
    <title>${escapeHtmlText(title)}</title>
    <meta name="description" content="${escapeHtmlAttr(description)}">
    <meta name="robots" content="${escapeHtmlAttr(robotsContent)}">
    <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}">
    ${profileHead.alternateLinks}
    <meta property="og:title" content="${escapeHtmlAttr(profileHead.ogTitle || title)}">
    <meta property="og:description" content="${escapeHtmlAttr(profileHead.ogDescription || description)}">
    <meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}">
    <meta property="og:type" content="${escapeHtmlAttr(profileHead.ogType || 'article')}">
    ${profileHead.ogLocale ? `<meta property="og:locale" content="${escapeHtmlAttr(profileHead.ogLocale)}">` : ''}
    ${profileHead.ogImage ? `<meta property="og:image" content="${escapeHtmlAttr(profileHead.ogImage)}">` : ''}
    ${profileHead.ogImageAlt ? `<meta property="og:image:alt" content="${escapeHtmlAttr(profileHead.ogImageAlt)}">` : ''}
    <meta name="twitter:card" content="${escapeHtmlAttr(profileHead.twitterCard || 'summary_large_image')}">
    <meta name="twitter:title" content="${escapeHtmlAttr(profileHead.twitterTitle || title)}">
    <meta name="twitter:description" content="${escapeHtmlAttr(profileHead.twitterDescription || description)}">
    ${profileHead.twitterImage ? `<meta name="twitter:image" content="${escapeHtmlAttr(profileHead.twitterImage)}">` : ''}
    ${profileHead.twitterImageAlt ? `<meta name="twitter:image:alt" content="${escapeHtmlAttr(profileHead.twitterImageAlt)}">` : ''}
${profileHead.jsonLdScripts || renderJsonLdScript(structuredData)}
    ${profileHead.resourceLinks}
    <script>${canonicalIndexable ? '' : 'window.__SEO_FORCE_NOINDEX__ = true; '}${INSECT_PROFILE_ROUTE_SHELL_MARKER} = true;</script>
    ${analyticsScript}
${assetTags}
  </head>
  <body>
    ${pageMarkup.renderProfileRoot(canonicalPath, 'insect', profileHtml)}
  </body>
</html>
`);
};

// URL に現れる名前（routeName・name・id）から種の id を引く表。同じ名前は先に並んでいる種に決める。
const readRouteToId = (routeSegment, collectionKey) => {
  let routeInventory = [];
  try {
    routeInventory = JSON.parse(
      readTextIfExists(
        path.join('dist', 'assets', 'data-lite', `${collectionKey}.json`),
      ) || '[]',
    );
  } catch {}
  const routeToId = new Map();
  for (const insect of routeInventory) {
    for (const candidate of [insect.routeName, insect.name, insect.id]) {
      const key = String(candidate || '').trim();
      const reservedId = getReservedInsectRouteOwner(routeSegment,key);
      if (reservedId && insect.id !== reservedId) continue;
      if (key && !routeToId.has(key)) routeToId.set(key, insect.id);
    }
  }
  return routeToId;
};

// The generators create route inventories before Vite knows the hashed asset
// names. Replace those intermediate redirect files with lightweight SPA entry
// shells so a direct visit or reload keeps the same React detail experience.
export const ensureInsectProfileRouteShells = (pageMarkup) => {
  try {
    const indexPath = path.join('dist', 'index.html');
    if (!fs.existsSync(indexPath)) return;
    const indexHtml = fs.readFileSync(indexPath, 'utf8');
    const routeGroups = [
      ...INSECT_PROFILE_ROUTE_SEGMENTS.map((segment) => ({
        baseDir: path.join('dist', segment),
        locale: 'ja',
        routeSegment: segment,
        collectionKey: INSECT_PROFILE_COLLECTION_KEYS[segment],
      })),
      ...INSECT_PROFILE_ROUTE_SEGMENTS.map((segment) => ({
        baseDir: path.join('dist', 'en', segment),
        locale: 'en',
        routeSegment: segment,
        collectionKey: INSECT_PROFILE_COLLECTION_KEYS[segment],
      })),
    ];
    let englishLegacyRouteMap = {};
    try {
      englishLegacyRouteMap = JSON.parse(
        readTextIfExists(path.join('dist', 'seo-route-map.insects.json')) || '{}',
      );
    } catch {}
    let count = 0;
    let preservedTaxonomyRedirects = 0;

    for (const { baseDir, locale, routeSegment, collectionKey } of routeGroups) {
      if (!fs.existsSync(baseDir)) continue;
      const routeToId = readRouteToId(routeSegment, collectionKey);
      const entries = fs.readdirSync(baseDir, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const decodedName = decodeRouteSegment(entry.name);
        if (!isSafeRouteSegment(decodedName)) continue;

        const sourceDir = path.join(baseDir, entry.name);
        const sourceIndex = path.join(sourceDir, 'index.html');
        if (!fs.existsSync(sourceIndex)) continue;

        const sourceHtml = fs.readFileSync(sourceIndex, 'utf8');
        if (sourceHtml.includes('name="x-redirect-kind" content="taxonomy-merge"')) {
          preservedTaxonomyRedirects++;
          continue;
        }
        let profile = readCanonicalProfile(sourceHtml);
        // Prefer the generated meta source on every run. A previously written
        // canonical shell is useful as a fallback, but it should never become
        // the source of truth for profile styles or structured content.
        const insectId = routeToId.get(decodedName);
        const mappedLegacyPath = locale === 'en' && insectId
          ? englishLegacyRouteMap[insectId]
          : insectId
            ? `/meta/${routeSegment}/${insectId}.html`
            : '';
        if (mappedLegacyPath) {
          profile = readGeneratedProfile(path.join('dist', ...decodePathSegments(mappedLegacyPath))) || profile;
        }

        const targetDir = path.join(baseDir, decodedName);
        const targetIndex = path.join(targetDir, 'index.html');
        const shellHtml = buildInsectProfileRouteShell({
          indexHtml,
          routeName: decodedName,
          routeSegment,
          locale,
          ...profile,
          pageMarkup,
        });
        fs.mkdirSync(targetDir, { recursive: true });
        if (readTextIfExists(targetIndex) !== shellHtml) {
          fs.writeFileSync(targetIndex, shellHtml, 'utf8');
        }
        if (sourceDir !== targetDir && fs.existsSync(sourceDir)) {
          fs.rmSync(sourceDir, { recursive: true, force: true });
        }
        count++;
      }
    }

    console.log(`[postbuild] Synced ${count} insect profile SPA route shell(s).`);
    console.log(
      `[postbuild] Preserved ${preservedTaxonomyRedirects} taxonomy-merge insect redirect(s).`,
    );
  } catch (error) {
    throw new Error('Failed to build insect profiles', { cause: error });
  }
};
