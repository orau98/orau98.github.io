// 植物の詳細ページ（/plant/コナラ/ など）のルートシェルと、別名・以前の名前からの入口。
import fs from 'fs';
import path from 'path';
import { mergePlantEntries } from '../../../src/utils/plantListMerge.js';
import { WITHDRAWN_PLANT_RECORDS, getPlantWithdrawal, withdrawnPlantMetaPaths } from '../../../src/utils/withdrawnPlantRecords.js';
import { buildPlantPath, FORMER_PLANT_ROUTES, getFormerPlantTarget, getFormerPlantMetaPaths } from '../../../src/utils/siteTaxonomy.js';
import { hasReviewedAodamoIdentity } from '../aodamoReviewedRoutes.mjs';
import { isIndexablePlantProfile } from '../dataLiteBuilders.mjs';
import { EN_SITE_NAME } from '../englishNaming.mjs';
import { hasNoindexRobotsMeta } from '../metaPageLinks.mjs';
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
import { buildLegacyMetaCompatibilityShell } from './legacyMetaShell.mjs';
import { compactProfileDocument, extractProfileHead, extractProfileSupplement } from './profileMarkup.mjs';
import { NO_PROFILE, readCanonicalProfile, readGeneratedProfile } from './profileSources.mjs';

const PLANT_PROFILE_ROUTE_SHELL_MARKER = 'window.__PLANT_ROUTE_SHELL__';

const buildPlantRouteMetadata = (plantName, locale, canonicalIndexable, profileHtml = '') => {
  const encodedPlantName = encodeURIComponent(plantName);
  const profileHead = extractProfileHead(profileHtml);
  if (locale === 'en') {
    const fallbackTitle = `${plantName} | Plant Profile | ${EN_SITE_NAME}`;
    const fallbackDescription = `Interactive plant profile for ${plantName}, showing recorded plant-insect relationships from Japan.`;
    return {
      lang: 'en',
      title: profileHead.title || fallbackTitle,
      description: profileHead.description || fallbackDescription,
      canonicalPath: `/en/plant/${encodedPlantName}/`,
      ogTitle: profileHead.ogTitle || profileHead.title || fallbackTitle,
      ogDescription: profileHead.ogDescription || profileHead.description || fallbackDescription,
      robotsContent: canonicalIndexable ? SPA_ROUTE_INDEX_ROBOTS : SPA_ROUTE_NOINDEX_ROBOTS,
      profileHead,
    };
  }
  const fallbackTitle = `${plantName} | 昆虫植物図鑑`;
  const fallbackDescription = `${plantName}を利用する昆虫と食草・訪花関係を検索できる昆虫植物図鑑の植物詳細ページ。`;
  return {
    lang: 'ja',
    title: profileHead.title || fallbackTitle,
    description: profileHead.description || fallbackDescription,
    canonicalPath: `/plant/${encodedPlantName}/`,
    ogTitle: profileHead.ogTitle || profileHead.title || fallbackTitle,
    ogDescription: profileHead.ogDescription || profileHead.description || fallbackDescription,
    robotsContent: canonicalIndexable ? SPA_ROUTE_INDEX_ROBOTS : SPA_ROUTE_NOINDEX_ROBOTS,
    profileHead,
  };
};

const buildPlantProfileRouteShell = ({
  indexHtml,
  plantName,
  locale,
  canonicalIndexable = false,
  profileHtml = '',
  pageMarkup,
}) => {
  const route = buildPlantRouteMetadata(plantName, locale, canonicalIndexable, profileHtml);
  const notice = getPlantWithdrawal(plantName, locale);
  let fallback = '';
  if (notice) {
    route.title = route.ogTitle = notice.heading;
    route.description = route.ogDescription = notice.description;
    const links = notice.links.map((link) =>
      `<li><a href="${escapeHtmlAttr(link.path)}">${escapeHtmlText(link.label)}</a></li>`).join('');
    fallback = `<noscript><h1>${escapeHtmlText(notice.heading)}</h1><p>${escapeHtmlText(notice.description)}</p><ul>${links}</ul></noscript>`;
  }
  const canonicalUrl = `${BASE_ORIGIN}${route.canonicalPath}`;
  const assetTags = pageMarkup.assetTags(extractSpaAssetTags(indexHtml));
  const siteIconTags = extractSiteIconTags(indexHtml);
  if (!assetTags) throw new Error('SPA asset tags are missing from dist/index.html');
  if (!siteIconTags) {
    throw new Error('Site icon tags are missing from dist/index.html');
  }
  const analyticsScript = extractAnalyticsLoaderScript(indexHtml);
  if (!analyticsScript) {
    throw new Error('Analytics loader script is missing from dist/index.html');
  }

  const alternateLinks = route.profileHead.alternateLinks;
  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: route.title,
    description: route.description,
    url: canonicalUrl,
    inLanguage: route.lang,
    isPartOf: {
      '@type': 'WebSite',
      name: route.lang === 'en' ? EN_SITE_NAME : '昆虫植物図鑑',
      url: `${BASE_ORIGIN}${route.lang === 'en' ? '/en/' : '/'}`,
    },
  };

  return compactProfileDocument(`<!doctype html>
<html lang="${escapeHtmlAttr(route.lang)}">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
${extractThemeBootstrap(indexHtml)}
${siteIconTags}
    <title>${escapeHtmlText(route.title)}</title>
    <meta name="description" content="${escapeHtmlAttr(route.description)}">
    <meta name="robots" content="${escapeHtmlAttr(route.robotsContent)}">
    <link rel="canonical" href="${escapeHtmlAttr(canonicalUrl)}">
${alternateLinks}
    <meta property="og:title" content="${escapeHtmlAttr(route.ogTitle)}">
    <meta property="og:description" content="${escapeHtmlAttr(route.ogDescription)}">
    <meta property="og:url" content="${escapeHtmlAttr(canonicalUrl)}">
    <meta property="og:type" content="${escapeHtmlAttr(route.profileHead.ogType || 'article')}">
    ${route.profileHead.ogLocale ? `<meta property="og:locale" content="${escapeHtmlAttr(route.profileHead.ogLocale)}">` : ''}
    ${route.profileHead.ogImage ? `<meta property="og:image" content="${escapeHtmlAttr(route.profileHead.ogImage)}">` : ''}
    ${route.profileHead.ogImageAlt ? `<meta property="og:image:alt" content="${escapeHtmlAttr(route.profileHead.ogImageAlt)}">` : ''}
    <meta name="twitter:card" content="${escapeHtmlAttr(route.profileHead.twitterCard || 'summary_large_image')}">
    <meta name="twitter:title" content="${escapeHtmlAttr(route.profileHead.twitterTitle || route.ogTitle)}">
    <meta name="twitter:description" content="${escapeHtmlAttr(route.profileHead.twitterDescription || route.ogDescription)}">
    ${route.profileHead.twitterImage ? `<meta name="twitter:image" content="${escapeHtmlAttr(route.profileHead.twitterImage)}">` : ''}
    ${route.profileHead.twitterImageAlt ? `<meta name="twitter:image:alt" content="${escapeHtmlAttr(route.profileHead.twitterImageAlt)}">` : ''}
${route.profileHead.jsonLdScripts || renderJsonLdScript(structuredData)}
    ${route.profileHead.resourceLinks}
    <script>${canonicalIndexable ? '' : 'window.__SEO_FORCE_NOINDEX__ = true; '}${PLANT_PROFILE_ROUTE_SHELL_MARKER} = ${JSON.stringify(plantName)};</script>
    ${analyticsScript}
${assetTags}
  </head>
  <body>
    ${notice ? '<div id="root"></div>' : pageMarkup.renderProfileRoot(route.canonicalPath, 'plant', profileHtml)}${fallback}
  </body>
</html>
`);
};

const collectExistingPlantRouteIndexes = (baseDir, locale, legacyRouteMap = {}) => {
  if (!fs.existsSync(baseDir)) return [];
  return fs.readdirSync(baseDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => {
      const plantName = decodeRouteSegment(entry.name);
      const indexPath = path.join(baseDir, entry.name, 'index.html');
      let profile = NO_PROFILE;
      let searchAlias = false;
      try {
        const sourceHtml = fs.readFileSync(indexPath, 'utf8');
        searchAlias = sourceHtml.includes('window.__PLANT_SEARCH_ALIAS__');
        profile = readCanonicalProfile(sourceHtml, { requireSafeSegments: true });
        // Always refresh from the generated meta document when it exists so
        // repeated postbuilds preserve profile CSS and the latest content.
        const mappedLegacyPath = locale === 'en' ? legacyRouteMap[plantName] : '';
        const generatedFile = mappedLegacyPath
          ? path.join('dist', ...decodePathSegments(mappedLegacyPath))
          : locale === 'en'
            ? path.join('dist', 'en', 'meta', 'plant', `${plantName}.html`)
            : path.join('dist', 'meta', 'plant', `${plantName}.html`);
        profile = readGeneratedProfile(generatedFile) || profile;
      } catch {}
      return {
        plantName,
        ...profile,
        sourceDir: path.join(baseDir, entry.name),
        targetDir: path.join(baseDir, plantName),
        indexPath,
        searchAlias,
      };
    })
    .filter(({ plantName, indexPath, searchAlias }) => !searchAlias
      && !FORMER_PLANT_ROUTES.has(plantName) && !WITHDRAWN_PLANT_RECORDS.has(plantName)
      && isSafeRouteSegment(plantName) && fs.existsSync(indexPath));
};

export const ensurePlantProfileRouteShells = (pageMarkup) => {
  try {
    const indexPath = path.join('dist', 'index.html');
    if (!fs.existsSync(indexPath)) return;

    const indexHtml = fs.readFileSync(indexPath, 'utf8');
    const routeGroups = [
      { baseDir: path.join('dist', 'plant'), locale: 'ja' },
      { baseDir: path.join('dist', 'en', 'plant'), locale: 'en' },
    ];
    let englishLegacyRouteMap = {};
    try {
      englishLegacyRouteMap = JSON.parse(
        readTextIfExists(path.join('dist', 'seo-route-map.plants.json')) || '{}',
      );
    } catch {}
    let count = 0;
    const readPlantData = (name) => JSON.parse(
      readTextIfExists(path.join('dist', 'assets', 'data-lite', `${name}.json`)) || '{}',
    );
    const plantDetails = readPlantData('plant-details');
    // 一覧と同じ統合名を使う。元表記だけを生成すると、別名に統合された一覧リンクや
    // プロフィールのみの植物はアプリ内では開けても直接アクセスが404になる。
    const searchablePlants = mergePlantEntries({
      hostPlants: readPlantData('hostplants'),
      flowerVisitPlants: readPlantData('flower-visit-plants'),
      deadLeafPlants: readPlantData('dead-leaf-plants'),
      plantDetails,
    });
    let aliasCount = 0;
    let fallbackCount = 0;
    const plantSeoRoutes = { ja: {}, en: {} };
    const recordPlantSeoRoute = (locale, plantName, html) => {
      const canonical = new URL(extractCanonicalHref(html), BASE_ORIGIN);
      plantSeoRoutes[locale][plantName] = {
        canonicalName: decodeRouteSegment(canonical.pathname.split('/').filter(Boolean).at(-1)),
        indexable: !hasNoindexRobotsMeta(html),
      };
    };

    for (const { baseDir, locale } of routeGroups) {
      const routes = collectExistingPlantRouteIndexes(
        baseDir,
        locale,
        locale === 'en' ? englishLegacyRouteMap : {},
      );
      for (const { plantName, canonicalIndexable, profileHtml, sourceDir, targetDir } of routes) {
        const routeIndexPath = path.join(targetDir, 'index.html');
        const shellHtml = buildPlantProfileRouteShell({
          indexHtml,
          plantName,
          locale,
          canonicalIndexable,
          profileHtml,
          pageMarkup,
        });
        fs.mkdirSync(targetDir, { recursive: true });
        if (readTextIfExists(routeIndexPath) !== shellHtml) {
          fs.writeFileSync(routeIndexPath, shellHtml, 'utf8');
        }
        recordPlantSeoRoute(locale, plantName, shellHtml);
        if (sourceDir !== targetDir && fs.existsSync(sourceDir)) {
          fs.rmSync(sourceDir, { recursive: true, force: true });
        }
        count++;
      }
      const existingNames = new Set(routes.map(({ plantName }) => plantName));
      for (const plantName of Object.keys(searchablePlants)) {
        if (!isSafeRouteSegment(plantName) || existingNames.has(plantName)) continue;
        const aliases = plantDetails[plantName]?.aliases || plantDetails[plantName]?.aliasNames || [];
        // 元表記に静的な内容があれば、その正規URLとindex設定をそのまま継承する。
        // 履歴でURLを正規化してからReactを起動し、アプリによるcanonicalの再変更を防ぐ。
        const target = routes.find((route) => aliases.includes(route.plantName) && extractProfileSupplement(route.profileHtml));
        const targetDir = path.join(baseDir, plantName);
        fs.mkdirSync(targetDir, { recursive: true });
        let shellHtml;
        if (target) {
          const targetPath = `/${locale === 'en' ? 'en/' : ''}plant/${encodeURIComponent(target.plantName)}/`;
          shellHtml = buildLegacyMetaCompatibilityShell({
            cleanHtml: readTextIfExists(path.join(baseDir, target.plantName, 'index.html')),
            sourceHtml: '',
            sourcePath: `/${locale === 'en' ? 'en/' : ''}plant/${encodeURIComponent(plantName)}/`,
            targetPath,
          }).replace('</head>', '    <script>window.__PLANT_SEARCH_ALIAS__ = true;</script>\n  </head>');
          aliasCount++;
        } else {
          // index対象の本文はメタ生成が担当する。対象外の短いプロフィールや
          // 1昆虫だけのページにはnoindexのアプリ入口を用意し、SEO基準は変えない。
          const detail = plantDetails[plantName] || {};
          if (searchablePlants[plantName].length >= 2 || (locale === 'ja'
            && [detail.profile, ...(detail.additionalProfiles || [])]
              .some((profile) => profile && isIndexablePlantProfile(profile, detail)))) {
            throw new Error(`Indexable plant content is missing: ${locale}/${plantName}`);
          }
          shellHtml = buildPlantProfileRouteShell({ indexHtml, plantName, locale, pageMarkup });
          fallbackCount++;
        }
        fs.writeFileSync(path.join(targetDir, 'index.html'), shellHtml, 'utf8');
        recordPlantSeoRoute(locale, plantName, shellHtml);
      }
      // The English generator groups these verified source spellings under the
      // accepted English-route name; Japanese source URLs remain independent.
      // Do not blanket-map the YList alias dictionary: some names have rank/scope
      // conflicts. Add only independently verified pairs and current matching data.
      if (locale === 'en') {
        // Authoritative alias evidence: FFPRI Acer palmatum (タカオカエデ、イロハカエデ),
        // FFPRI Machilus japonica (ホソバタブ), Tokyo Park Causonis/Cayratia japonica
        // spelling confirmation, and Kahaku Celtis boninensis (リュウキュウエノキ).
        // Tateishi, Wakita & Kajita (2008), pp. 199–201, give both Japanese
        // names for Entada phaseoloides. Keep モダマ (E. tonkinensis) distinct.
        // https://www.jstage.jst.go.jp/article/apg/59/3/59_KJ00005124834/_pdf#page=8
        const sourceAliasPairs = [['シンジュ', 'ニワウルシ'], ['ヨグソミネバリ', 'ミズメ'], ['イロハカエデ', 'イロハモミジ'], ['タカオカエデ', 'イロハモミジ'], ['ホソバタブ', 'アオガシ'], ['ヤブガラシ', 'ヤブカラシ'], ['リュウキュウエノキ', 'クワノハエノキ'], ['コウシュンモダマ', 'ヒメモダマ'],
          // 環境省 秩父多摩甲斐国立公園 指定植物335 https://www.env.go.jp/content/000164490.pdf#page=3
          ['アイヅシモツケ', 'アイズシモツケ'],
          // 国土交通省 太田川 https://www.cgr.mlit.go.jp/ootagawa/Bio/plants/index082.htm
          ['アシ', 'ヨシ'],
          // 尾瀬産維管束植物相とその再検討 550 https://eprints.lib.hokudai.ac.jp/repo/huscap/all/85003/12_p175-197_EM_LT80.pdf#page=27
          ['オオバヤナギ', 'トカチヤナギ'],
          // 三河の植物観察 https://mikawanoyasou.org/data/nagabatatitubosumire.htm
          ['ナガバノタチツボスミレ', 'ナガバタチツボスミレ'],
          // 熊本大学薬学部薬用植物園 https://www.pharm.kumamoto-u.ac.jp/yakusodb/detail/004627.php
          ['ヒョウタンボク', 'キンギンボク'],
          // https://www.pharm.kumamoto-u.ac.jp/yakusodb/detail/007431.php
          ['ポーポー', 'ポポー'],
        ];
        // Build the reviewed Fraxinus source alias here, not in the English
        // meta generator: preexisting bare redirect files are otherwise
        // normalized into independently canonical SPA profile shells.
        if (hasReviewedAodamoIdentity(plantDetails)) sourceAliasPairs.push(['コバノトネリコ', 'アオダモ']);
        const ylistAliases = readPlantData('ylist-lite').aliasToCanonical || {};
        for (const [sourceName, acceptedName] of sourceAliasPairs) {
          const currentFile = path.join(baseDir, sourceName, 'index.html');
          if (plantSeoRoutes.en[sourceName]) continue;
          const target = plantSeoRoutes.en[acceptedName];
          const valid = plantSeoRoutes.ja[sourceName] &&
            ylistAliases[sourceName] === acceptedName &&
            plantDetails[acceptedName]?.aliases?.includes(sourceName) &&
            target?.canonicalName === acceptedName;
          if (!valid) {
            if (readTextIfExists(currentFile)?.includes('__EN_SOURCE_PLANT_ALIAS__')) fs.rmSync(currentFile);
            continue;
          }
          const sourcePath = buildPlantPath(sourceName, 'en');
          const targetPath = buildPlantPath(acceptedName, 'en');
          const cleanHtml = readTextIfExists(path.join(baseDir, acceptedName, 'index.html'));
          const shell = buildLegacyMetaCompatibilityShell({ cleanHtml, sourceHtml: '', sourcePath, targetPath })
            .replace('</head>', '    <script>window.__PLANT_SEARCH_ALIAS__ = true; window.__EN_SOURCE_PLANT_ALIAS__ = true;</script>\n  </head>');
          fs.mkdirSync(path.dirname(currentFile), { recursive: true });
          fs.writeFileSync(currentFile, shell, 'utf8');
          recordPlantSeoRoute(locale, sourceName, shell);
          aliasCount++;
        }
      }
      // Previously published URLs remain entrances; they must never become separate plant records.
      for (const plantName of WITHDRAWN_PLANT_RECORDS.keys()) {
        if (Object.hasOwn(searchablePlants, plantName)) {
          throw new Error(`Reinstated plant needs a current profile: ${plantName}`);
        }
        const targetPath = buildPlantPath(plantName, locale);
        const cleanHtml = buildPlantProfileRouteShell({ indexHtml, plantName, locale, pageMarkup });
        const dir = path.join(baseDir, plantName);
        fs.mkdirSync(dir, { recursive: true });
        fs.writeFileSync(path.join(dir, 'index.html'), cleanHtml, 'utf8');
        const shell = buildLegacyMetaCompatibilityShell({ cleanHtml, sourceHtml: '', sourcePath: targetPath, targetPath });
        for (const file of withdrawnPlantMetaPaths(plantName, locale)) {
          const dest = path.join('dist', file);
          fs.mkdirSync(path.dirname(dest), { recursive: true });
          fs.writeFileSync(dest, shell, 'utf8');
        }
      }
      for (const previousName of FORMER_PLANT_ROUTES.keys()) {
        const currentName = getFormerPlantTarget(previousName, locale);
        if (Object.hasOwn(searchablePlants, previousName)) {
          throw new Error(`Invalid retired plant route: ${previousName} -> ${currentName}`);
        }
        if (!plantSeoRoutes[locale][currentName]) continue;
        const sourcePath = buildPlantPath(previousName, locale);
        const targetPath = buildPlantPath(currentName, locale);
        const cleanHtml = readTextIfExists(path.join(baseDir, currentName, 'index.html'));
        const shell = buildLegacyMetaCompatibilityShell({ cleanHtml, sourceHtml: '', sourcePath, targetPath });
        const previousFiles = [
          path.join(baseDir, previousName, 'index.html'),
          ...getFormerPlantMetaPaths(previousName, locale).map((file) => path.join('dist', file)),
        ];
        for (const file of previousFiles) {
          fs.mkdirSync(path.dirname(file), { recursive: true });
          fs.writeFileSync(file, shell, 'utf8');
        }
      }
    }
    const seoMapPath = path.join('dist', 'assets', 'data-lite', 'plant-seo-routes.json');
    fs.mkdirSync(path.dirname(seoMapPath), { recursive: true });
    fs.writeFileSync(seoMapPath, JSON.stringify(plantSeoRoutes), 'utf8');

    console.log(`[postbuild] Synced ${count} plant profile SPA route shell(s).`);
    console.log(`[postbuild] Synced ${aliasCount} plant search alias entrance(s) and ${fallbackCount} noindex fallback(s).`);
  } catch (error) {
    console.warn('[postbuild] Failed to sync plant profile SPA route shells:', error?.message || error);
    process.exitCode = 1;
  }
};
