// 英語サイトでの植物: 正規の名前、表示名、ページのURL、写真。
import { comparePlantImageDisplayPriority } from '../../../../src/utils/filename.js';
import { buildPlantCanonicalMaps } from '../../../../src/utils/plantListMerge.js';
import { buildPlantPath } from '../../../../src/utils/siteTaxonomy.js';
import { cleanString, normalizePlantNameLite } from '../../dataLiteBuilders.mjs';
import { buildJapaneseReferenceLabel, getPrimaryEnglishName, slugifyScientificLabel } from '../../englishNaming.mjs';
import { getRetainedPlantMetaSlug } from '../../plantMetaSlugHistory.mjs';
import { createSafeFileName, createUniqueSlug } from './siteFiles.mjs';

export function normalizePlantDetail(plantName, plantDetails) {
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

export function buildPlantDisplay(detail, plantName) {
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

export function getPlantImageFiles(plantName, plantDetail, allPlantImages) {
  if (!Array.isArray(allPlantImages) || allPlantImages.length === 0) return [];
  const baseJapanese = cleanString(plantName).split(/[（(]/)[0].trim();
  const baseScientific = slugifyScientificLabel(plantDetail?.scientificName);
  return allPlantImages.filter((file) => {
    const raw = file.replace(/\.[^.]+$/i, '');
    return raw.startsWith(baseJapanese) || (baseScientific && raw.includes(baseScientific.replace(/-/g, '_')));
  }).sort(comparePlantImageDisplayPriority);
}

function resolveCanonicalName(plantName, aliasToCanonical) {
  const normalized = normalizePlantNameLite(plantName) || plantName;
  return aliasToCanonical[plantName] || aliasToCanonical[normalized] || normalized;
}

export function buildPlantRecordMap(hostPlantsMap, plantDetails, ylistLite, additionalPageNames = []) {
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
      const canonical = resolveCanonicalName(plantName, aliasToCanonical);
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

// 本文に並べる植物。英語ページの無い植物は href が null
export function buildPlantListItems(plantNames, plantRecords, plantDetails, aliasToCanonical) {
  return plantNames.map((plantName) => {
    const canonical = resolveCanonicalName(plantName, aliasToCanonical);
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
