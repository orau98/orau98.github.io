import { getPrimaryEnglishName } from './englishNaming.js';
import { compareLocalizedValues } from './localizedCompare.js';
import { toAliasList } from './plantListMerge.js';
import { normalizePlantKey } from './plantNameUtils.js';
import { getPlantFamilyLabel, matchesPlantTaxon } from './plantTaxonLabels.js';
import { filterBySearchQuery } from './searchQuery.js';
import { getSearchMatchTier } from './searchRelevance.js';

// 植物一覧の絞り込みと並べ替え、一覧の植物ごとの値（名前・昆虫・食草や訪花の有無）。
// 一覧の1件は mergePlantEntries の結果の [植物名, 昆虫名の配列]。

// 学名の空白をそろえる。和名はそのまま返す
const normalizeLatinBinomialPlain = (name) => {
  if (!name || typeof name !== 'string') return name;
  const t = name.trim();
  // If contains Japanese, return as-is
  if (/[\u3040-\u30FF\u3400-\u9FFF]/.test(t)) return t;
  // Already binomial -> collapse multiple spaces to single
  const spaced = t.match(/^([A-Z][a-z]+)\s+([a-z-]{3,})(.*)$/);
  if (spaced) return `${spaced[1]} ${spaced[2]}${spaced[3] || ''}`.trim();
  return t;
};

/** 表示中の言語での植物の名前。並べ替えにも使う */
export const getPlantPrimaryName = (plantName, plantDetails, isEnglish) => {
  const detail = plantDetails[plantName] || {};
  if (isEnglish) {
    return getPrimaryEnglishName({
      scientificName: detail.scientificName,
      japaneseName: plantName,
      fallback: plantName,
    });
  }
  return /[A-Za-z]/.test(plantName) && !/[\u3040-\u30FF\u3400-\u9FFF]/.test(plantName)
    ? normalizeLatinBinomialPlain(plantName)
    : plantName;
};

/** 植物名をキーにした表（食草・訪花）に載っているか。表のキーは表記をそろえた名前のこともある */
export const hasPlantEntry = (index, plantName) => {
  if (index?.[plantName]) return true;
  const normalizedPlant = normalizePlantKey(plantName);
  return Boolean(normalizedPlant && index?.[normalizedPlant]);
};

/** その植物を利用する昆虫の種数。集計にない植物は null */
export const getPlantInsectCount = (plantInsectStats, plantName) => {
  const normalizedPlant = normalizePlantKey(plantName);
  const statsCount =
    plantInsectStats?.countsByPlant?.[plantName] ??
    (normalizedPlant && plantInsectStats?.countsByPlant?.[normalizedPlant]);
  return Number.isFinite(statsCount) && statsCount >= 0 ? statsCount : null;
};

/** その植物を利用する昆虫の名前。集計にない植物は fallbackNames を使う */
export const getPlantInsectNames = (plantInsectStats, plantName, fallbackNames) => {
  const normalizedPlant = normalizePlantKey(plantName);
  const statsNames =
    plantInsectStats?.namesByPlant?.[plantName] ||
    (normalizedPlant && plantInsectStats?.namesByPlant?.[normalizedPlant]);
  const names = Array.isArray(statsNames) && statsNames.length > 0 ? statsNames : fallbackNames;
  // 和名を持つ種を先頭にし、学名だけの種が要約の先頭に来て
  // 雑然とするのを避ける
  return [...names].sort((a, b) => {
    const isLatinA = /^[A-Za-z]/.test(String(a).trim());
    const isLatinB = /^[A-Za-z]/.test(String(b).trim());
    return isLatinA === isLatinB ? 0 : isLatinA ? 1 : -1;
  });
};

/** 条件に合う植物だけを残す（順番は変えない） */
export const filterPlantEntries = (mergedHostPlants, {
  plantDetails,
  hostPlants,
  flowerVisitPlants,
  imageMap,
  familyFilter,
  orderFilter,
  visitFilter,
  hostOnlyFilter,
  photoFilter,
  includeProfileOnly,
  searchQuery,
}) => {
  const criteriaFiltered = Object.entries(mergedHostPlants).filter(([plantName, insects]) => {
    // Explicitly exclude empty, undefined, or invalid plant names
    if (
      !plantName ||
      plantName.trim() === '' ||
      plantName === 'undefined' ||
      plantName === 'null'
    ) {
      return false;
    }

    if (!includeProfileOnly && (!Array.isArray(insects) || insects.length === 0)) {
      return false;
    }

    const detail = plantDetails[plantName] || {};
    if (familyFilter && !matchesPlantTaxon(detail, 'family', familyFilter)) return false;
    if (orderFilter && !matchesPlantTaxon(detail, 'order', orderFilter)) return false;

    if (visitFilter !== 'all') {
      const isFlowerOnly = hasPlantEntry(flowerVisitPlants, plantName) && !hasPlantEntry(hostPlants, plantName);
      if (!isFlowerOnly) return false;
    }
    if (hostOnlyFilter && !hasPlantEntry(hostPlants, plantName)) return false;
    if (photoFilter === 'has' && !imageMap.has(plantName)) return false;

    return true;
  });

  // 検索語での絞り込み（和名・別名・科・属・目・学名）。空白で区切った語はすべて含むもの、
  // 無ければどれかを含むもの（例:「コナラ クヌギ」→ コナラとクヌギ）。漢字・通称は図鑑の表記に読み替える
  return filterBySearchQuery(criteriaFiltered, searchQuery, ([plantName]) => {
    const detail = plantDetails[plantName] || {};
    return [
      plantName,
      detail.family,
      detail.familyLatin,
      normalizeLatinBinomialPlain(detail.scientificName || ''),
      detail.genus,
      detail.order,
      detail.orderLatin,
      ...toAliasList(detail.aliases || detail.aliasNames),
      ...(detail.ambiguousAliases || []),
    ].map((value) => String(value || '').toLowerCase());
  });
};

/** 並べ替えた新しい配列を返す。relevanceTerm があれば、その語との名前の一致度を最優先にする */
export const sortPlantEntries = (entries, {
  isEnglish,
  plantDetails,
  imageMap,
  plantInsectStats,
  sortMode,
  relevanceTerm,
}) => {
  const matchTierCache = new Map();
  const getMatchTier = (plantName) => {
    if (matchTierCache.has(plantName)) return matchTierCache.get(plantName);
    const detail = plantDetails[plantName] || {};
    const tier = getSearchMatchTier({
      names: [plantName, ...toAliasList(detail.aliases || detail.aliasNames)],
      scientificNames: [normalizeLatinBinomialPlain(detail.scientificName || '')],
    }, relevanceTerm);
    matchTierCache.set(plantName, tier);
    return tier;
  };
  const getRelatedCount = ([plantName, insects]) =>
    getPlantInsectCount(plantInsectStats, plantName) ?? insects.length;

  return [...entries].sort((entryA, entryB) => {
    const [a] = entryA;
    const [b] = entryB;

    if (a === '不明') return 1;
    if (b === '不明') return -1;
    if (relevanceTerm) {
      const tierDiff = getMatchTier(a) - getMatchTier(b);
      if (tierDiff !== 0) return tierDiff;
    }
    if (sortMode === 'image') {
      const aHasImage = imageMap.has(a);
      const bHasImage = imageMap.has(b);
      if (aHasImage && !bHasImage) return -1;
      if (!aHasImage && bHasImage) return 1;
    }
    if (sortMode === 'family') {
      const familyCompare = compareLocalizedValues(
        getPlantFamilyLabel(plantDetails[a] || {}, isEnglish),
        getPlantFamilyLabel(plantDetails[b] || {}, isEnglish),
        isEnglish,
      );
      if (familyCompare !== 0) return familyCompare;
    }
    if (sortMode === 'related') {
      const countDiff = getRelatedCount(entryB) - getRelatedCount(entryA);
      if (countDiff !== 0) return countDiff;
    }
    // どの並びでも、同じ順位の中は名前順で整列（写真なしが集まる後半でも探しやすく）
    return compareLocalizedValues(
      getPlantPrimaryName(a, plantDetails, isEnglish),
      getPlantPrimaryName(b, plantDetails, isEnglish),
      isEnglish,
    );
  });
};
