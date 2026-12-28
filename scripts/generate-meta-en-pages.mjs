// 英語の静的ページ（public/en/）と、種名・植物名のURLや旧URLに置く転送ページを書き出す。
// ここにはデータの読み込みから書き出しまでの流れだけを置き、ページの中身は lib/meta/en/ で作る。
// 訪問者が見る画面は src/ 側で作る。公開時に postbuild（lib/postbuild/profileMarkup.mjs）がここのHTMLから写すのは、
// head の値と、JavaScript が無いとき用の記録・出典（noscript）だけ。
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  getPreviousInsectMetaSlug,
  getPreviousInsectRouteNames,
  getReservedInsectRouteOwner,
} from '../src/utils/insectScientificName.js';
import { buildInsectPath } from '../src/utils/insectSlug.js';
import { buildPlantCanonicalMaps, mergePlantEntries } from '../src/utils/plantListMerge.js';
import { buildPlantPath, getPreviousInsectSection, INSECT_SECTION_CONFIGS } from '../src/utils/siteTaxonomy.js';
import { collectionPlantDetailsOnly } from './lib/collectionMeta.mjs';
import { makeNamedSubstrateMetaInsectIndex } from './lib/namedSubstrateMeta.mjs';
import { cleanString, normalizePlantNameLite } from './lib/dataLiteBuilders.mjs';
import {
  buildJapaneseReferenceLabel,
  EN_TYPE_LABELS,
  getPrimaryEnglishName,
  slugifyScientificLabel,
} from './lib/englishNaming.mjs';
import { queueToyamaiRedirects } from './lib/toyamaiRedirects.mjs';
import { queueStructural7Redirects } from './lib/structural7Redirects.mjs';
import { queueScolytinae2Redirects } from './lib/scolytinae2Redirects.mjs';
import { queueMiccolamiaRedirects } from './lib/miccolamia22679Redirects.mjs';
import { loadMergedTaxonRedirects } from './lib/mergedTaxonRedirects.mjs';
import {
  BASE_ORIGIN,
  DATA_LITE_DIR,
  EN_META_DIR,
  PLANT_IMAGES_DIR,
  PUBLIC_DIR,
  PUBLIC_EN_DIR,
  TAXON_AUDIT_PATHS,
} from './lib/meta/config.mjs';
import { buildHomePage, writeSectionIndexPages } from './lib/meta/en/indexPages.mjs';
import { buildEnglishInsectPage } from './lib/meta/en/insectPage.mjs';
import { buildEnglishPlantPage } from './lib/meta/en/plantPage.mjs';
import { buildPlantDisplay, buildPlantRecordMap, getPlantImageFiles } from './lib/meta/en/plantRecords.mjs';
import { PLANT_SECTION, SECTION_CONFIGS } from './lib/meta/en/sections.mjs';
import { createUniqueSlug } from './lib/meta/en/siteFiles.mjs';
import {
  buildLegacyInsectSlug,
  buildLegacyRedirectHtml,
  createLegacyRedirectQueue,
  listLegacyRouteNames,
  writeLegacyRedirects,
} from './lib/meta/legacyRedirects.mjs';
import { isIndexableEnglishMetaHref } from './lib/metaEnglishAlternates.mjs';
import { getPreviousPlantMetaSlug } from './lib/plantMetaSlugHistory.mjs';
import { getPlantInsectUsage } from './lib/plantUsage.mjs';
import previousInsectMetaSlugs from './lib/previousInsectMetaSlugs.json' with { type: 'json' };

const __filename = fileURLToPath(import.meta.url);

// Former URLs of previously nonindexable bark beetle records stay nonindexable.
const NOINDEX_FORMER_URL_INSECT_IDS = new Set(['species-2988', 'species-2358', 'species-2283', 'species-1830', 'species-SC207', 'species-SC032', 'species-SC072', 'species-22364', 'species-22415', 'species-22538', 'species-23070', 'species-22242', 'species-21893']);

// This URL was published for the pink bollworm under another species' name.
const misassignedSlug = 'crocidosema-plebejana';
const misassignedMetaPath = `/en/meta/moth/${misassignedSlug}.html`;

function loadJson(fileName, fallback) {
  const filePath = path.join(DATA_LITE_DIR, fileName);
  return fs.existsSync(filePath) ? JSON.parse(fs.readFileSync(filePath, 'utf-8')) : fallback;
}

// 書き出した種ページの情報。一覧・植物ページからのリンクと、旧URLの転送先に使う
function buildInsectEntry(insect, type, slug) {
  return {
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
}

// 種名のURL（/en/{種別}/{名前}/）に置く転送ページを登録する。以前の名前や種別のURLも同じ種へ送る
function queueInsectLegacyRedirects(legacyRedirects, { insect, entry, section, scientificSlug }) {
  const { type } = entry;
  const title = `${entry.primaryName} | ${section.singularLabel} profile from Japan`;
  for (const name of getPreviousInsectRouteNames(insect.id)) {
    if (entry.japaneseRouteNames.includes(name)) continue;
    legacyRedirects.add(
      `/en/${type}/${buildLegacyInsectSlug(name, insect.id)}/index.html`,
      entry.cleanHref,
      title,
      'taxonomy-merge',
    );
  }
  const previousSection = getPreviousInsectSection(insect.id);
  if (previousSection && previousSection !== type) {
    legacyRedirects.add(
      `/en/meta/${previousSection}/${encodeURIComponent(scientificSlug)}.html`,
      entry.href,
      title,
      'taxonomy-merge',
    );
    for (const name of new Set([...entry.japaneseRouteNames, insect.id])) {
      legacyRedirects.add(
        `/en/${previousSection}/${buildLegacyInsectSlug(name, insect.id)}/index.html`,
        entry.cleanHref,
        title,
        'taxonomy-merge',
      );
    }
  }
  // 名前の無い種には、種名のURLも無い
  if (!cleanString(insect.name || insect.japaneseName)) return;
  for (const routeName of new Set(entry.japaneseRouteNames)) {
    const reservedId = getReservedInsectRouteOwner(type, routeName);
    if (reservedId && reservedId !== insect.id) continue;
    legacyRedirects.add(
      `/en/${type}/${buildLegacyInsectSlug(routeName, insect.id)}/index.html`,
      entry.href,
      title,
    );
  }
}

function writeInsectPages({ insectsByType, plantRecords, plantDetails, aliasToCanonical, legacyRedirects }) {
  const insectEntriesByType = new Map();
  const insectEntriesById = new Map();
  const insectObjectsByJapaneseName = new Map();
  const usedInsectSlugsByType = new Map();
  const insectRouteMap = {};
  for (const section of SECTION_CONFIGS) {
    const { type } = section;
    const entries = [];
    const usedSlugs = new Set();
    insectEntriesByType.set(type, entries);
    usedInsectSlugsByType.set(type, usedSlugs);
    for (const insect of insectsByType[type]) {
      // Keep existing English metadata URLs when a scientific name is corrected.
      const scientificSlug = previousInsectMetaSlugs[insect.id] || slugifyScientificLabel(insect.scientificName);
      const slug = createUniqueSlug(
        scientificSlug || cleanString(insect.id),
        usedSlugs,
        `${type}-${usedSlugs.size + 1}`,
      );
      const html = buildEnglishInsectPage({
        insect,
        section,
        plantRecords,
        plantDetails,
        aliasToCanonical,
      });
      fs.writeFileSync(path.join(EN_META_DIR, type, `${slug}.html`), html);
      const entry = buildInsectEntry(insect, type, slug);
      entries.push(entry);
      insectEntriesById.set(insect.id, entry);
      if (isIndexableEnglishMetaHref(entry.href, PUBLIC_DIR)) {
        insectRouteMap[insect.id] = entry.href;
      }
      queueInsectLegacyRedirects(legacyRedirects, { insect, entry, section, scientificSlug });

      const japaneseName = cleanString(insect.name || insect.japaneseName);
      if (!japaneseName) continue;
      if (!insectObjectsByJapaneseName.has(japaneseName)) {
        insectObjectsByJapaneseName.set(japaneseName, []);
      }
      insectObjectsByJapaneseName.get(japaneseName).push({ ...insect, type });
    }
  }
  return {
    insectEntriesByType,
    insectEntriesById,
    insectObjectsByJapaneseName,
    usedInsectSlugsByType,
    insectRouteMap,
  };
}

// 学名の訂正などで使わなくなった種ページのURLを現行ページへ送る。転送後も noindex を保つURLを返す
function queueFormerInsectUrls({ insectEntriesById, usedInsectSlugsByType, legacyRedirects }) {
  const legacyInsectNoindexPaths = new Set();
  for (const [id, entry] of insectEntriesById) {
    const oldSlug = getPreviousInsectMetaSlug(id);
    if (!oldSlug) continue;
    const previousPath = `/en/meta/${entry.type}/${oldSlug}.html`;
    if (entry.href === previousPath) continue;
    if (usedInsectSlugsByType.get(entry.type).has(oldSlug)) {
      throw new Error(`[meta-en] former scientific name URL belongs to another record: ${previousPath}`);
    }
    if (NOINDEX_FORMER_URL_INSECT_IDS.has(id) && !isIndexableEnglishMetaHref(entry.href, PUBLIC_DIR)) legacyInsectNoindexPaths.add(previousPath);
    legacyRedirects.add(previousPath, entry.cleanHref, entry.primaryName, 'taxonomy-merge');
  }

  const pinkBollworm = insectEntriesById.get('species-1498');
  if (pinkBollworm) {
    if (usedInsectSlugsByType.get(pinkBollworm.type)?.has(misassignedSlug)) {
      throw new Error(`[meta-en] misassigned insect slug conflicts: ${misassignedSlug}`);
    }
    legacyRedirects.add(
      misassignedMetaPath,
      pinkBollworm.cleanHref,
      `${pinkBollworm.primaryName} | Moth profile from Japan`,
      'taxonomy-merge',
    );
  }
  return legacyInsectNoindexPaths;
}

// 分類統合で削除した旧IDのURLを、正本ページへ恒久転送する。統合した件数を返す
function writeMergedTaxonRedirects({ insectEntriesById, usedInsectSlugsByType, legacyRedirects }) {
  const mergedTaxonRedirects = loadMergedTaxonRedirects(TAXON_AUDIT_PATHS);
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
          lang: 'en',
          title,
          targetUrl: `${BASE_ORIGIN}${canonical.href}`,
          noindex: false,
          redirectKind: 'taxonomy-merge',
        }),
      );
    }
    const canonicalRouteNames = new Set(canonical.japaneseRouteNames || []);
    for (const legacyName of listLegacyRouteNames(redirect, canonicalRouteNames)) {
      legacyRedirects.add(
        `/en/${canonical.type}/${buildLegacyInsectSlug(legacyName, redirect.duplicateId)}/index.html`,
        canonical.cleanHref,
        title,
        'taxonomy-merge',
      );
    }
  }
  return mergedTaxonRedirects.length;
}

function findRelatedInsects({ plantName, relatedNames, insectObjectsByJapaneseName, aliasToCanonical }) {
  return relatedNames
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
        return Object.values(getPlantInsectUsage(insect, plantName, normalize)).some(Boolean);
      });
    })
    .filter(Boolean)
    .filter((insect, index, array) => array.findIndex((candidate) => candidate.id === insect.id) === index);
}

function writePlantPages({
  plantRecords,
  hostPlantsMap,
  aliasToCanonical,
  allPlantImages,
  insectObjectsByJapaneseName,
  insectEntriesById,
  substrateInsectsForPlant,
  legacyRedirects,
}) {
  const plantEntries = [];
  const plantRouteMap = {};
  const legacyPlantNoindexPaths = new Set();
  const sortedRecords = Array.from(plantRecords.values())
    .sort((a, b) => a.canonicalName.localeCompare(b.canonicalName, 'ja'));
  for (const plantRecord of sortedRecords) {
    const relatedInsects = [...new Map([
      ...findRelatedInsects({
        plantName: plantRecord.canonicalName,
        relatedNames: hostPlantsMap[plantRecord.canonicalName] || [],
        insectObjectsByJapaneseName,
        aliasToCanonical,
      }),
      ...substrateInsectsForPlant(plantRecord.canonicalName),
    ].map(insect => [insect.id, insect])).values()];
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
    fs.writeFileSync(path.join(EN_META_DIR, 'plant', `${plantRecord.slug}.html`), html);
    const display = buildPlantDisplay(plantRecord.detail, plantRecord.canonicalName);
    const title = `${display.primaryName} | Plant profile from Japan`;
    plantEntries.push({
      href: plantRecord.href,
      cleanHref: buildPlantPath(plantRecord.canonicalName, 'en'),
      primaryName: display.primaryName,
      scientificName: display.scientificName,
      japaneseReference: display.japaneseReference,
    });
    if (isIndexableEnglishMetaHref(plantRecord.href, PUBLIC_DIR)) {
      plantRouteMap[plantRecord.canonicalName] = plantRecord.href;
    }
    legacyRedirects.add(
      `/en/plant/${encodeURIComponent(plantRecord.canonicalName)}/index.html`,
      plantRecord.href,
      title,
    );
    const previousPlantSlug = getPreviousPlantMetaSlug(plantRecord.canonicalName);
    if (previousPlantSlug && plantRecord.slug !== previousPlantSlug) {
      if ([...plantRecords.values()].some(record => record.slug === previousPlantSlug)) {
        throw new Error(`[meta-en] former plant metadata URL belongs to another record: ${previousPlantSlug}`);
      }
      const previousPath = `/en/meta/plant/${encodeURIComponent(previousPlantSlug)}.html`;
      legacyPlantNoindexPaths.add(previousPath);
      legacyRedirects.add(
        previousPath,
        buildPlantPath(plantRecord.canonicalName, 'en'),
        title,
        'taxonomy-merge',
      );
    }
  }
  return { plantEntries, plantRouteMap, legacyPlantNoindexPaths };
}

function writeRouteMap(fileName, routeMap, locale) {
  const sortedRouteMap = Object.fromEntries(Object.entries(routeMap).sort(([a], [b]) => a.localeCompare(b, locale)));
  fs.writeFileSync(path.join(PUBLIC_DIR, fileName), `${JSON.stringify(sortedRouteMap, null, 2)}\n`);
}

function logSummary({ counts, legacyRedirects, mergedTaxonCount, unwrittenRedirectCount }) {
  console.log('[meta-en] done');
  console.log(`[meta-en] moths: ${counts.moth}`);
  console.log(`[meta-en] butterflies: ${counts.butterfly}`);
  console.log(`[meta-en] beetles: ${counts.beetle}`);
  console.log(`[meta-en] longhorn beetles: ${counts.longhornbeetle}`);
  console.log(`[meta-en] bark beetles: ${counts.barkbeetle}`);
  console.log(`[meta-en] leaf beetles: ${counts.leafbeetle}`);
  console.log(`[meta-en] aphids: ${counts.aphid}`);
  console.log(`[meta-en] plants: ${counts.plant}`);
  console.log(`[meta-en] legacy redirects: ${legacyRedirects.redirects.size}`);
  console.log(`[meta-en] merged taxon redirects: ${mergedTaxonCount}`);
  if (legacyRedirects.conflicts > 0) {
    console.warn(`[meta-en] skipped conflicting legacy redirects: ${legacyRedirects.conflicts}`);
  }
  if (unwrittenRedirectCount > 0) {
    console.warn(`[meta-en] skipped writing legacy redirects: ${unwrittenRedirectCount}`);
  }
}

async function generateEnglishMetaPages() {
  console.log('[meta-en] Generating English meta pages...');

  const allPlantImages = fs.existsSync(PLANT_IMAGES_DIR)
    ? fs.readdirSync(PLANT_IMAGES_DIR).filter((file) => /\.(jpe?g|png|gif|webp)$/i.test(file))
    : [];
  const insectsByType = Object.fromEntries(
    INSECT_SECTION_CONFIGS.map(({ type, collectionKey }) => [type, loadJson(`${collectionKey}.json`, [])]),
  );
  const plantDetails = loadJson('plant-details.json', {});
  const hostPlantsMap = mergePlantEntries({
    hostPlants: loadJson('hostplants.json', {}),
    flowerVisitPlants: loadJson('flower-visit-plants.json', {}),
    deadLeafPlants: loadJson('dead-leaf-plants.json', {}),
    // 全プロフィールを追加して既定の静的ページ母集団を拡大しない。
    plantDetails: collectionPlantDetailsOnly(plantDetails),
    maps: buildPlantCanonicalMaps(plantDetails),
  });
  const ylistLite = loadJson('ylist-lite.json', { plants: {}, aliasToCanonical: {} });

  fs.rmSync(PUBLIC_EN_DIR, { recursive: true, force: true });
  fs.mkdirSync(EN_META_DIR, { recursive: true });
  Object.keys(insectsByType).forEach((type) => fs.mkdirSync(path.join(EN_META_DIR, type), { recursive: true }));
  fs.mkdirSync(path.join(EN_META_DIR, 'plant'), { recursive: true });

  // 昆虫の記録がなくても英語ページを作る植物: 植物相の調査記録、別の植物と紛れる別名、写真のどれかがあるもの。
  // 日本語ページの条件は dataLiteBuilders.mjs の collectPlantPageNames。片方に足したら、もう片方にも要るか確かめる
  const additionalPageNames = Object.keys(plantDetails).filter((name) =>
    plantDetails[name]?.floraOccurrences?.length || plantDetails[name]?.ambiguousAliases?.length || getPlantImageFiles(name, plantDetails[name], allPlantImages).length > 0,
  );
  const { plantRecords, aliasToCanonical } = buildPlantRecordMap(hostPlantsMap, plantDetails, ylistLite, additionalPageNames);

  // 旧URLが重なると先に登録した転送先が残るため、登録は 種 → 以前の種ページ → 統合で消えた種 → 植物 の順にする
  const legacyRedirects = createLegacyRedirectQueue();
  const {
    insectEntriesByType,
    insectEntriesById,
    insectObjectsByJapaneseName,
    usedInsectSlugsByType,
    insectRouteMap,
  } = writeInsectPages({ insectsByType, plantRecords, plantDetails, aliasToCanonical, legacyRedirects });
  const legacyInsectNoindexPaths = queueFormerInsectUrls({
    insectEntriesById,
    usedInsectSlugsByType,
    legacyRedirects,
  });
  const mergedTaxonCount = writeMergedTaxonRedirects({
    insectEntriesById,
    usedInsectSlugsByType,
    legacyRedirects,
  });
  const structural7Noindex=queueStructural7Redirects({locale:'en',canonicalById:insectEntriesById,resolveTarget:i=>i.cleanHref,legacyRedirects,publicDir:PUBLIC_DIR});
    for(const route of queueToyamaiRedirects({locale:'en',canonicalById:insectEntriesById,resolveTarget:i=>i.cleanHref,legacyRedirects,publicDir:PUBLIC_DIR}))structural7Noindex.add(route);
  const sc2Aliases=queueScolytinae2Redirects({locale:'en',canonicalById:insectEntriesById,resolveTarget:i=>i.cleanHref,legacyRedirects,publicDir:PUBLIC_DIR});
  const miccolamiaRoutes = queueMiccolamiaRedirects({locale:'en',canonicalById:insectEntriesById,resolveTarget:i=>i.cleanHref,legacyRedirects,publicDir:PUBLIC_DIR});
  const { plantEntries, plantRouteMap, legacyPlantNoindexPaths } = writePlantPages({
    plantRecords,
    hostPlantsMap,
    aliasToCanonical,
    allPlantImages,
    insectObjectsByJapaneseName,
    insectEntriesById,
    substrateInsectsForPlant: makeNamedSubstrateMetaInsectIndex(Object.values(insectsByType).flat(), normalizePlantNameLite),
    legacyRedirects,
  });

  // 種別ごとの、一覧に載せたページの数
  const counts = {};
  for (const section of SECTION_CONFIGS) {
    counts[section.type] = writeSectionIndexPages(section, insectEntriesByType.get(section.type));
  }
  counts.plant = writeSectionIndexPages(PLANT_SECTION, plantEntries);
  const unwrittenRedirectCount = writeLegacyRedirects(legacyRedirects.redirects, {
    publicDir: PUBLIC_DIR,
    lang: 'en',
    logPrefix: '[meta-en]',
    pageOptions: (routePath) => ({
      noindex: routePath === misassignedMetaPath || legacyPlantNoindexPaths.has(routePath) || sc2Aliases.has(routePath) || legacyInsectNoindexPaths.has(routePath) || ((structural7Noindex.has(routePath)||miccolamiaRoutes.has(routePath))&&!routePath.endsWith('/index.html')),
      preserveQueryAndHash: structural7Noindex.has(routePath)&&routePath.endsWith('/index.html'),
    }),
  });
  writeRouteMap('seo-route-map.insects.json', insectRouteMap);
  writeRouteMap('seo-route-map.plants.json', plantRouteMap, 'ja');
  fs.writeFileSync(path.join(PUBLIC_EN_DIR, 'index.html'), buildHomePage(counts));
  logSummary({ counts, legacyRedirects, mergedTaxonCount, unwrittenRedirectCount });
}

export { buildEnglishInsectPage, buildEnglishPlantPage, buildPlantRecordMap, SECTION_CONFIGS };
if (process.argv[1] && fs.existsSync(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(__filename)) {
  generateEnglishMetaPages().catch((error) => {
    console.error('[meta-en] failed:', error);
    process.exitCode = 1;
  });
}
