import { getLocalizedTaxonomyLabel, getPrimaryEnglishName } from './englishNaming.js';
import { cleanPlantName } from './hostResource.js';
import { buildPlantDisplayData } from './insectCardData.js';
import { getInsectSeasonMonths } from './insectDetailNotes.js';
import { isEnglishLocale } from './locale.js';
import { compareLocalizedValues } from './localizedCompare.js';
import logger from './logger.js';
import { getHistoricalInsectSearchTerms } from './historicalInsectSearchTerms.js';
import { getSearchMatchTier, splitNameList } from './searchRelevance.js';
import { hiraganaToKatakana, normalizeNFKC } from './text.js';

// 昆虫一覧の絞り込み（食草・科・属・出現期・分類名）・並べ替えと、科・属の選択肢。

// 食草欄でプレースホルダー扱いにする文字列
const HOST_PLACEHOLDERS = ['不明', '未知', '不詳', '未確認', '未記載', 'なし', '未登録', '不詳種', '不明種'];

const ENGLISH_MONTHS = { Jan: 1, Feb: 2, Mar: 3, Apr: 4, May: 5, Jun: 6, Jul: 7, Aug: 8, Sep: 9, Oct: 10, Nov: 11, Dec: 12 };

const SEASON_MONTHS = {
  spring: [3, 4, 5],
  summer: [6, 7, 8],
  autumn: [9, 10, 11],
  winter: [12, 1, 2],
};

const getVisibleName = (insect, isEnglish) =>
  isEnglish
    ? getPrimaryEnglishName({
        scientificName: insect?.scientificName,
        japaneseName: insect?.name,
        fallback: insect?.id,
      })
    : insect?.name || insect?.scientificName || insect?.id || '';

const getFamilyLabel = (insect, locale) =>
  getLocalizedTaxonomyLabel({
    locale,
    japaneseName: insect?.classification?.familyJapanese || insect?.family,
    scientificName: insect?.classification?.family,
  });

const getSubfamilyLabel = (insect, locale) =>
  getLocalizedTaxonomyLabel({
    locale,
    japaneseName: insect?.classification?.subfamilyJapanese,
    scientificName: insect?.classification?.subfamily,
  });

const getTribeLabel = (insect, locale) =>
  getLocalizedTaxonomyLabel({
    locale,
    japaneseName: insect?.classification?.tribeJapanese,
    scientificName: insect?.classification?.tribe,
  });

const getGenus = (insect) => {
  const genus = (insect?.genus || insect?.classification?.genus || '').trim();
  if (genus || !insect?.scientificName) return genus;
  // 属の欄が空なら、学名の先頭の語から取る
  const [firstWord] = insect.scientificName.trim().split(/\s+/);
  return /^[A-Z]/.test(firstWord) ? firstWord : '';
};

const uniqueSorted = (values, locale) => {
  const isEnglish = isEnglishLocale(locale);
  return Array.from(new Set(values)).sort((a, b) => compareLocalizedValues(a, b, isEnglish));
};

export const getInsectFamilyOptions = (insects, locale) =>
  uniqueSorted(
    insects.map((insect) => getFamilyLabel(insect, locale)).filter((family) => family && family !== '不明'),
    locale,
  );

export const getInsectGenusOptions = (insects, locale) =>
  uniqueSorted(insects.map(getGenus).filter(Boolean), locale);

const isPlaceholderHost = (name) => {
  if (!name) return true;
  const stripped = cleanPlantName(name.replace(/[．。]/g, '.').trim());
  if (!stripped) return true;
  return HOST_PLACEHOLDERS.some(h => stripped === h || stripped.startsWith(h)) ||
    /^unknown/i.test(stripped);
};

const splitPlants = (value) => {
  if (typeof value === 'string') {
    return value.split(/[;；、,]/).map((p) => p.trim());
  }
  if (Array.isArray(value)) {
    return value.map((p) => (p || '').trim());
  }
  return [];
};

const hasRealHost = (insect) => {
  if (!insect.hostPlants) return false;

  const plantNames = [];
  splitPlants(insect.hostPlants)
    .filter(Boolean)
    .forEach((p) => {
      const cleaned = cleanPlantName(p);
      if (cleaned) plantNames.push(cleaned);
    });

  // 「不明」「未知」などのプレースホルダーだけの場合は false
  return plantNames.some((p) => !isPlaceholderHost(p));
};

// monthFilter は月の選択肢の文字（「6月」か「Jun」）
const appearsInMonth = (insect, monthFilter) => {
  const month = parseInt(monthFilter.replace('月', ''), 10) || ENGLISH_MONTHS[monthFilter];
  return Boolean(month) && getInsectSeasonMonths(insect).includes(month);
};

const appearsInSeason = (insect, season) =>
  getInsectSeasonMonths(insect).some((month) => SEASON_MONTHS[season]?.includes(month));

const normalizeText = (v) => (v || '').trim().toLowerCase();

const isInFamily = (insect, family) =>
  [
    insect.family,
    insect.classification?.familyJapanese,
    insect.classification?.family,
  ].map(normalizeText).includes(normalizeText(family));

// 分類名の一部が一致するか。和名はひらがなの検索語でも一致させる
const matchesClassification = (insect, term) => {
  const nfkcTerm = normalizeNFKC(term);
  const lowerTerm = nfkcTerm.toLowerCase();
  const katakanaTerm = hiraganaToKatakana(nfkcTerm).toLowerCase();
  const { classification, scientificName } = insect;
  const japaneseNames = [classification?.familyJapanese, classification?.subfamilyJapanese, classification?.tribeJapanese];
  const latinNames = [classification?.genus, classification?.family, classification?.subfamily, classification?.tribe, scientificName];
  return japaneseNames.some((name) => name?.toLowerCase().includes(lowerTerm) || name?.toLowerCase().includes(katakanaTerm)) ||
    latinNames.some((name) => name?.toLowerCase().includes(lowerTerm));
};

/**
 * 食草・科・属・出現期・分類名の条件に合う昆虫だけを残す（順番は変えない）。
 * 検索語・写真・グループは MothList で絞る。
 * classificationTerm は分類名のリンクから開いたときの分類名（なければ空）。
 */
export const filterInsectsByCriteria = (insects, {
  hostFilter,
  familyFilter,
  genusFilter,
  emergenceFilter,
  seasonFilter,
  classificationTerm,
}) => {
  try {
    logger.debug('DEBUG: Filtering moths, total count:', insects.length);

    return insects.filter((insect) => {
      try {
        if (!insect) return false;

        // 食草の条件がなくても調べる（食草の形が壊れた記録は、ここで例外になり一覧から除かれる）
        const hasHost = hasRealHost(insect);
        if (hostFilter === 'has' && !hasHost) return false;
        if (hostFilter === 'none' && hasHost) return false;

        if (familyFilter && !isInFamily(insect, familyFilter)) return false;
        if (genusFilter && getGenus(insect).toLowerCase() !== genusFilter.toLowerCase()) return false;
        if (emergenceFilter && !appearsInMonth(insect, emergenceFilter)) return false;
        if (seasonFilter && !appearsInSeason(insect, seasonFilter)) return false;
        if (classificationTerm && !matchesClassification(insect, classificationTerm)) return false;
        return true;
      } catch (error) {
        logger.error('Error filtering moth:', insect, error);
        return false;
      }
    });
  } catch (error) {
    logger.error('Error in filteredMoths calculation:', error);
    return [];
  }
};

// ソート比較のたびに植物名パース/出現期抽出を再実行すると
// 全件ソートでO(n log n)回の重い処理になるため、種IDでメモ化する
const memoizeByInsect = (compute) => {
  const cache = new Map();
  return (insect) => {
    const key = insect?.id ?? insect;
    if (!cache.has(key)) cache.set(key, compute(insect));
    return cache.get(key);
  };
};

const countLinkedPlants = (insect) => {
  const data = buildPlantDisplayData(insect);
  return data.hostNames.length + data.flowerNames.length;
};

const getFirstMonth = (insect) => {
  const months = getInsectSeasonMonths(insect);
  return months.length ? Math.min(...months) : 99;
};

// 検索結果を分類でまとめるための順位。名前の分かる最も上の階級（科→亜科→族→属）を使う
const getClassificationPriority = (insect, locale) => {
  if (insect.classification) {
    const familyLabel = getFamilyLabel(insect, locale);
    if (familyLabel) return { level: 1, name: familyLabel };
    const subfamilyLabel = getSubfamilyLabel(insect, locale);
    if (subfamilyLabel) return { level: 2, name: subfamilyLabel };
    const tribeLabel = getTribeLabel(insect, locale);
    if (tribeLabel) return { level: 3, name: tribeLabel };
    if (insect.classification.genus) return { level: 4, name: insect.classification.genus };
  }
  return { level: 5, name: getVisibleName(insect, isEnglishLocale(locale)) };
};

/**
 * 並べ替えた新しい配列を返す。
 * relevanceTerm があれば、その語との名前の一致度を最優先にする。
 * isSearching なら、写真あり優先の並びの中を分類（科→亜科→族→属）でまとめる。
 */
export const sortInsects = (insects, {
  locale,
  sortMode,
  relevanceTerm,
  isSearching,
  imageMap,
}) => {
  try {
    const isEnglish = isEnglishLocale(locale);
    const hasImage = (insect) => imageMap.has(insect.id);
    const getPlantCount = memoizeByInsect(countLinkedPlants);
    const getMonth = memoizeByInsect(getFirstMonth);
    const getMatchTier = memoizeByInsect((insect) => getSearchMatchTier({
      names: [insect?.name, ...splitNameList(insect?.alternativeNames), ...getHistoricalInsectSearchTerms(insect?.id).japanese],
      scientificNames: [insect?.scientificName, ...splitNameList(insect?.synonyms, /[;；]/), ...getHistoricalInsectSearchTerms(insect?.id).scientific],
    }, relevanceTerm));

    return [...insects].sort((a, b) => {
      if (relevanceTerm) {
        const tierDiff = getMatchTier(a) - getMatchTier(b);
        if (tierDiff !== 0) return tierDiff;
      }
      if (sortMode === 'image') {
        const hasImageA = hasImage(a);
        const hasImageB = hasImage(b);
        if (hasImageA && !hasImageB) return -1;
        if (!hasImageA && hasImageB) return 1;
        if (isSearching) {
          const priorityA = getClassificationPriority(a, locale);
          const priorityB = getClassificationPriority(b, locale);
          if (priorityA.level !== priorityB.level) return priorityA.level - priorityB.level;
          if (priorityA.name !== priorityB.name) {
            return compareLocalizedValues(priorityA.name, priorityB.name, isEnglish);
          }
        }
      }
      if (sortMode === 'family') {
        const familyCompare = compareLocalizedValues(getFamilyLabel(a, locale), getFamilyLabel(b, locale), isEnglish);
        if (familyCompare !== 0) return familyCompare;
      }
      if (sortMode === 'plantCount') {
        const countDiff = getPlantCount(b) - getPlantCount(a);
        if (countDiff !== 0) return countDiff;
      }
      if (sortMode === 'season') {
        const monthDiff = getMonth(a) - getMonth(b);
        if (monthDiff !== 0) return monthDiff;
      }
      return compareLocalizedValues(getVisibleName(a, isEnglish), getVisibleName(b, isEnglish), isEnglish);
    });
  } catch (error) {
    logger.error('Error in sortedMoths calculation:', error);
    return insects;
  }
};
