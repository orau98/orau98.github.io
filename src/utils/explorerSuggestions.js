import { getAssetBase } from './assetPaths.js';
import { buildJapaneseReferenceLabel, getPrimaryEnglishName } from './englishNaming.js';
import {
  comparePlantImageDisplayPriority,
  createSafePlantFilename,
  createSafeScientificPlantFilename,
} from './filename.js';
import { buildResizedImageUrl } from './imageSrcset.js';
import { globalJapaneseToScientificMapping } from './insectImageMappings.js';
import { buildInsectImageBaseCandidates, resolveImageBaseCandidates } from './insectImageResolver.js';
import { buildInsectPath } from './insectSlug.js';
import { isEnglishLocale } from './locale.js';
import { toAliasList } from './plantListMerge.js';
import { getHistoricalInsectSearchTerms, getExactHistoricalInsectSearchOwner } from './historicalInsectSearchTerms.js';
import { splitNameList } from './searchRelevance.js';
import { buildPlantPath } from './siteTaxonomy.js';
import { hiraganaToKatakana, normalizeNFKC } from './text.js';

// 検索窓に入力中の語から候補を作る。候補は2種類ある。
// - 種・植物: detailPath を持ち、選ぶとその個別ページへ移る
// - 科・属などの分類: detailPath がなく、選ぶとその名前で一覧を検索する

const MAX_SUGGESTIONS = 10;

// 語に一致した候補を集める。同じキーの候補は一致度が高い方だけを残し、
// 一致度の高い順（同じなら見つけた順）に返す
const createSuggestionCollector = (normalizedTerm) => {
  const term = normalizedTerm.toLowerCase();
  const katakanaTerm = hiraganaToKatakana(normalizedTerm).toLowerCase();
  const suggestionsByKey = new Map();
  let sequence = 0;

  // 完全一致 500、先頭の一致 350、途中の一致 200、一致しなければ 0
  const getMatchScore = (value) => {
    if (!value) return 0;
    const lower = String(value).toLowerCase();
    if (!lower) return 0;
    if (lower === term || lower === katakanaTerm) return 500;
    if (lower.startsWith(term) || lower.startsWith(katakanaTerm)) return 350;
    if (lower.includes(term) || lower.includes(katakanaTerm)) return 200;
    return 0;
  };

  const registerSuggestion = (item, dedupeKey, score) => {
    const key = String(dedupeKey || '').trim();
    if (!key || score <= 0) return;
    const existing = suggestionsByKey.get(key);
    if (!existing || score > existing.score) {
      suggestionsByKey.set(key, {
        item,
        score,
        order: sequence++,
      });
    }
  };

  const listSuggestions = () =>
    Array.from(suggestionsByKey.values())
      .sort((a, b) => b.score - a.score || a.order - b.order)
      .slice(0, MAX_SUGGESTIONS)
      .map((entry) => entry.item);

  return { getMatchScore, registerSuggestion, listSuggestions };
};

const getInsectImageUrl = (insect, insectImageIndex) => {
  const mappedFilename = globalJapaneseToScientificMapping.get(insect?.name);
  const [filename] = resolveImageBaseCandidates(
    buildInsectImageBaseCandidates(insect, mappedFilename),
    { ...insectImageIndex, includeUnresolved: false },
  );
  if (!filename) return null;
  return buildResizedImageUrl({
    baseUrl: getAssetBase(),
    folder: 'insects',
    filename,
    width: 320,
  });
};

// 「科で検索」などの候補。一致度が同じなら、先に並べたものが先に出る
const getInsectTaxonCandidates = (insect, isEnglish) =>
  isEnglish
    ? [
        { value: insect.classification?.family, label: 'Search family' },
        { value: insect.classification?.subfamily, label: 'Search subfamily' },
        { value: insect.classification?.tribe, label: 'Search tribe' },
        { value: insect.classification?.genus, label: 'Search genus', nameIsScientific: true },
        { value: insect.classification?.familyJapanese, label: 'Search family (Japanese)' },
        { value: insect.classification?.subfamilyJapanese, label: 'Search subfamily (Japanese)' },
        { value: insect.classification?.tribeJapanese, label: 'Search tribe (Japanese)' },
      ]
    : [
        { value: insect.classification?.familyJapanese, label: '科で検索' },
        { value: insect.classification?.subfamilyJapanese, label: '亜科で検索' },
        { value: insect.classification?.tribeJapanese, label: '族で検索' },
        { value: insect.classification?.genus, label: '属で検索', nameIsScientific: true },
        { value: insect.classification?.family, label: '科名(学名)で検索' },
        { value: insect.classification?.subfamily, label: '亜科名(学名)で検索' },
        { value: insect.classification?.tribe, label: '族名(学名)で検索' },
      ];

const addInsectSuggestions = (
  { getMatchScore, registerSuggestion },
  { allInsects, insectImageIndex, locale },
) => {
  const isEnglish = isEnglishLocale(locale);
  for (const insect of allInsects) {
    const alternativeNames = splitNameList(insect.alternativeNames, /[、,，]/);
    const scientificSynonyms = splitNameList(insect.synonyms, /[;；]/);
    const historical=getHistoricalInsectSearchTerms(insect.id);
    const insectScore = Math.max(
      ...historical.japanese.map(getMatchScore),
      ...historical.scientific.map(getMatchScore),
      getMatchScore(insect.name),
      getMatchScore(insect.scientificName),
      ...alternativeNames.map((name) => getMatchScore(name)),
      ...scientificSynonyms.map((name) => getMatchScore(name)),
    );

    const insectType = insect.type || 'moth';

    // 画像URL解決・パス生成はマッチした候補に対してのみ行う
    // （全件で先に実行すると1打鍵ごとに全昆虫の画像照合が走る）
    if (insectScore > 0) {
      const insectPrimaryName = isEnglish
        ? getPrimaryEnglishName({
            scientificName: insect.scientificName,
            japaneseName: insect.name,
            fallback: insect.name,
          })
        : insect.name;
      const insectSecondaryName = isEnglish
        ? buildJapaneseReferenceLabel(insect.name)
        : insect.scientificName;
      const insectSuggestion = {
        name: insectPrimaryName,
        value:
          isEnglish && insect.scientificName
            ? insect.scientificName
            : insect.name,
        type: insectType,
        subText: insectSecondaryName,
        nameIsScientific: isEnglish && Boolean(insect.scientificName),
        subTextIsScientific: !isEnglish && Boolean(insect.scientificName),
        image: getInsectImageUrl(insect, insectImageIndex),
        detailPath: buildInsectPath(insect, locale),
      };
      registerSuggestion(insectSuggestion, `insect:${insect.name}`, insectScore);
    }

    for (const candidate of getInsectTaxonCandidates(insect, isEnglish)) {
      const candidateScore = getMatchScore(candidate.value);
      if (candidateScore <= 0) continue;
      registerSuggestion(
        {
          name: candidate.value,
          value: candidate.value,
          type: insectType,
          subText: candidate.label,
          nameIsScientific: Boolean(candidate.nameIsScientific),
        },
        `${insectType}:${candidate.value}`,
        candidateScore,
      );
    }
  }
};

const getPlantImageUrl = (plantName, detail, baseToPlantFiles) => {
  if (!plantName || baseToPlantFiles.size === 0) return null;
  const aliases = toAliasList(detail.aliases || detail.aliasNames);
  const baseName = plantName.replace(/[（(].*[）)]/g, '').trim();
  const scientificBase = createSafeScientificPlantFilename(detail.scientificName || '');
  const candidates = new Set([
    plantName,
    baseName,
    createSafePlantFilename(plantName),
    createSafePlantFilename(baseName),
    scientificBase,
    ...aliases.flatMap((name) => {
      const trimmed = (name || '').trim();
      const base = trimmed.split(' ')[0];
      const cleaned = createSafePlantFilename(trimmed);
      const cleanedBase = createSafePlantFilename(base);
      return [trimmed, base, cleaned, cleanedBase];
    }),
  ].filter(Boolean));
  let matches = [];
  for (const candidate of candidates) {
    if (baseToPlantFiles.has(candidate)) {
      matches.push(...baseToPlantFiles.get(candidate));
    }
  }
  if (matches.length === 0) return null;
  matches.sort(comparePlantImageDisplayPriority);
  const filename = matches[0];
  return `${getAssetBase()}images/resized/plants/${encodeURIComponent(filename)}.1024.jpg`;
};

const getPlantTaxonCandidates = (detail, isEnglish) =>
  (isEnglish
    ? [
        { value: detail.familyLatin, label: 'Search family' },
        { value: detail.orderLatin, label: 'Search order' },
        { value: detail.genus, label: 'Search genus', nameIsScientific: true },
        { value: detail.family, label: 'Search family (Japanese)' },
        { value: detail.familyName, label: 'Search family (Japanese)' },
        { value: detail.order, label: 'Search order (Japanese)' },
      ]
    : [
        { value: detail.family, label: '科で検索' },
        { value: detail.familyName, label: '科で検索' },
        { value: detail.familyLatin, label: '科名(学名)で検索' },
        { value: detail.order, label: '目で検索' },
        { value: detail.orderLatin, label: '目名(学名)で検索' },
        { value: detail.genus, label: '属で検索', nameIsScientific: true },
      ]
).filter(c => c.value);

const addPlantSuggestions = (
  { getMatchScore, registerSuggestion },
  { hostPlants, flowerVisitPlants, deadLeafPlants, plantDetails, baseToPlantFiles, locale },
) => {
  const isEnglish = isEnglishLocale(locale);
  const plantNameSet = new Set(Object.keys(hostPlants));
  [...Object.keys(flowerVisitPlants || {}), ...Object.keys(deadLeafPlants)].forEach((name) => {
    if (name) plantNameSet.add(name);
  });
  Object.entries(plantDetails || {}).forEach(([name, detail]) => {
    if (name && (detail?.profile || detail?.floraOccurrences?.length || detail?.ambiguousAliases?.length)) plantNameSet.add(name);
  });
  const plantNames = Array.from(plantNameSet);

  for (const plant of plantNames) {
    const detail = plantDetails?.[plant] || {};
    const aliases = toAliasList(detail.aliases || detail.aliasNames);
    const plantScore = Math.max(
      getMatchScore(plant),
      getMatchScore(detail.scientificName),
      ...aliases.map((alias) => getMatchScore(alias)),
      // A matching historical name must be discoverable on the five-item
      // mobile suggestions list, but never outrank its exact standard name.
      ...(detail.ambiguousAliases || []).map((alias) => {
        const score = getMatchScore(alias);
        return score === 500 ? 400 : score === 350 ? 300 : score === 200 ? 100 : 0;
      }),
    );

    // 画像URL解決・パス生成はマッチした候補に対してのみ行う
    if (plantScore > 0) {
      const plantPrimaryName = isEnglish
        ? getPrimaryEnglishName({
            scientificName: detail.scientificName,
            japaneseName: plant,
            fallback: plant,
          })
        : plant;
      const canonicalSuggestion = {
        name: plantPrimaryName,
        value:
          isEnglish && detail.scientificName
            ? detail.scientificName
            : plant,
        type: 'plant',
        subText: isEnglish
          ? buildJapaneseReferenceLabel(plant)
          : detail.scientificName || detail.family || detail.familyName,
        nameIsScientific: isEnglish && Boolean(detail.scientificName),
        subTextIsScientific: !isEnglish && Boolean(detail.scientificName),
        image: getPlantImageUrl(plant, detail, baseToPlantFiles),
        detailPath: buildPlantPath(plant, locale),
      };
      registerSuggestion(canonicalSuggestion, `plant:${plant}`, plantScore);
    }

    for (const candidate of getPlantTaxonCandidates(detail, isEnglish)) {
      const candidateScore = getMatchScore(candidate.value);
      if (candidateScore > 0) {
        registerSuggestion({
          name: candidate.value,
          value: candidate.value,
          type: 'plant',
          subText: candidate.label,
          nameIsScientific: Boolean(candidate.nameIsScientific),
        }, `plant:${candidate.value}`, candidateScore);
      }
    }
  }
};

/**
 * 表示中のタブ（昆虫／植物）の候補を、一致度の高い順に最大10件返す。
 * insectImageIndex は useInsectImageIndex の { imageNames, imageExtensions, normalizedEntries }、
 * baseToPlantFiles は groupPlantImageFilesByBase の結果。
 */
export const buildExplorerSuggestions = ({
  searchTerm,
  activeTab,
  locale,
  allInsects,
  insectImageIndex,
  hostPlants,
  flowerVisitPlants,
  deadLeafPlants,
  plantDetails,
  baseToPlantFiles,
}) => {
  // 全角スペース（NFKCで半角になる）や半角カナも吸収してから比べる
  const normalizedTerm = normalizeNFKC(searchTerm || '').trim();
  if (!normalizedTerm) return [];
  const collector = createSuggestionCollector(normalizedTerm);
  if (activeTab === 'insects') {
    const owner=getExactHistoricalInsectSearchOwner(normalizedTerm);
    addInsectSuggestions(collector, { allInsects:owner?allInsects.filter(i=>i.id===owner):allInsects, insectImageIndex, locale });
  } else {
    addPlantSuggestions(collector, {
      hostPlants,
      flowerVisitPlants,
      deadLeafPlants,
      plantDetails,
      baseToPlantFiles,
      locale,
    });
  }
  return collector.listSuggestions();
};
