import { getPlantRecordRole, isFlowerVisitRecord } from '../../src/utils/flowerVisitPlants.js';
export { isFlowerVisitRecord };
import { isNamedSubstrateEvidence } from '../../src/utils/sourceNonfeedingEvidence.js';
import { NON_PLANT_RESOURCE_NAMES, isNonPlantResourceName, isPlantHostRecord } from '../../src/utils/hostResource.js';
import { extractFamilyFromPlantName, isUnambiguousPlantAlias, resolveHostPlantHomonym, unambiguousPlantAliases } from '../../src/utils/plantNameUtils.js';

export { isNonPlantResourceName, isPlantHostRecord };

export const cleanString = (value) => (value ?? '').toString().trim();

// 科・目のラテン名の大文字小文字ゆれ（ROSACEAE / rosaceae 等）を正規形
// （先頭大文字+小文字）へ統一する。出典によって表記が割れると、英語UIの
// 科フィルタが同一科を別項目として分裂させ、どれを選んでも部分集合しか
// 表示されなくなる
export const normalizeLatinTaxonName = (value = '') => {
  const v = cleanString(value);
  if (!/^[A-Za-z]+$/.test(v)) return v;
  return v.charAt(0).toUpperCase() + v.slice(1).toLowerCase();
};

export const SUSPICIOUS_PLANT_NAME_SET = new Set([
  ...NON_PLANT_RESOURCE_NAMES,
  '葉',
  '葉裏',
  '葉表',
  '茎',
  '茎と葉裏',
  '主として茎',
  '根',
  '成葉の裏面',
  '生長部の茎と葉裏',
  '新梢の生長部',
  '新梢の茎',
  '穂',
  '地中の根',
  // 植物ではない/曖昧すぎるホスト記録（菌類・動物質・総称）。昆虫側の食性記録としては
  // 残すが、植物一覧・植物ページには載せない。
  'カワラタケ  などの菌類',
  'カワラタケ (サルノコシカケ科) などの菌',
  '魚粉などの動物質',
  'シリアル食品や豆類などの植物性のもの',
  'アブラナ科その他の草本など多種の植物',
  '多種の植物',
]);

const SUSPICIOUS_PLANT_NAME_PATTERNS = [
  /^[,、，]/,
  /^の/,
  /^(および|およぴ|と)/,
  /^(であり|であるが|には少ない|に多く|これらの植物と混生していれば|の一種)$/,
  /菌類に侵された|枯れ(?:葉|木|枝|菜)|朽ち木|樹皮下|樹皮|材部|被害果|落ち葉/,
  /[(（][^)）]*$/,   // 閉じ括弧のない括弧を含む（例：「Spiraea nipponica(本州」）
];

export function normalizePlantNameLite(plantName) {
  if (!plantName || typeof plantName !== 'string') return '';
  let value = plantName.trim();
  if (!value || value === '不明') return '';
  value = value.replace(/[（(][^）)]*科[^）)]*[）)]/g, '');
  value = value.replace(/[（(][^）)]*[）)]$/g, '');
  value = value.replace(/^[）)]/, '');
  return value.trim();
}

export const isSuspiciousPlantName = (value) => {
  const normalized = cleanString(value);
  if (!normalized) return false;
  return (
    SUSPICIOUS_PLANT_NAME_SET.has(normalized) ||
    SUSPICIOUS_PLANT_NAME_PATTERNS.some((pattern) => pattern.test(normalized))
  );
};

// メタページ生成（scripts/generate-meta-pages.js の isValidPlantName）と同基準で
// 「植物として表示・ページ化する価値のある名前か」を判定する。
// data-lite の植物インデックスにも同じ基準を適用することで、
// 「SPA一覧には出るがメタページが無く外部からは404」という不整合を防ぐ。
const INVALID_PLANT_NAME_PATTERNS = [
  /科が$/, // 「キョウチクトウ科が」
  /^記録[）)]?$/,
  /^が記録[）)]?$/,
  /^[)）][^(（]*$/, // 「）」で始まる（括弧の後半のみ・全角/半角対応）
  /^[,、，]/,
  /[(（][^)）]*$/, // 閉じ括弧のない括弧
];
const DESCRIPTIVE_PLANT_NAME_PATTERNS = [
  /野外で/, /飼育下で/, /から記録/, /による飼育/, /幼虫[がはを]/, /成虫[がはを]/,
  /海外では/, /ヨーロッパでは/, /日本では/, /を食[すし]/, /を好む/, /から[得発]られ/,
  /ことが[判知]明/, /推[測定]される/, /と[思考]われる/, /に固有/, /に寄生/, /害虫/,
  /栽培/, /発生する/, /生息/, /分布/, /寄主植物/, /とするが$/, /植物で$/, /植物であるが$/,
  /が主な/, /を主な/, /から子実体へ/, /の樹皮下から/,
];
const TAXONOMIC_TOKEN_PATTERNS = [
  /^comb\.\s*nov\.?$/i, /^sp\.?$/i, /^spp\.?$/i, /^var\.?$/i, /^subsp\.?$/i,
  /^f\.?$/i, /^emend\.?$/i, /^nom\.\s*nud\.?$/i, /^auct\.?$/i, /^non$/i,
  /^sensu$/i, /^cf\.?$/i, /^aff\.?$/i,
];

export const isValidPlantName = (plantName) => {
  const trimmed = cleanString(plantName);
  if (!trimmed || trimmed === '不明') return false;
  if (SUSPICIOUS_PLANT_NAME_SET.has(trimmed)) return false;
  if (trimmed.length < 2 || trimmed.length > 50) return false;
  if (/^[[(（]?\s*\d{3,4}\s*[\])）)]*\s*$/.test(trimmed)) return false;
  if (INVALID_PLANT_NAME_PATTERNS.some((p) => p.test(trimmed))) return false;
  if (/[。．]/.test(trimmed) || /で(飼育|採卵|得られ|記録)/.test(trimmed) || /による/.test(trimmed) || /からの/.test(trimmed)) return false;
  if (/^[-ー]/.test(trimmed)) return false;
  if (/^\([^)]*\)$/.test(trimmed)) return false;
  if (TAXONOMIC_TOKEN_PATTERNS.some((p) => p.test(trimmed))) return false;
  if (/[0-9０-９]月[上中下]旬|[0-9０-９]月頃/.test(trimmed)) return false;
  if (DESCRIPTIVE_PLANT_NAME_PATTERNS.some((p) => p.test(trimmed))) return false;
  if (/^[0-9０-９]+$/.test(trimmed) || /^[A-Za-z]+$/.test(trimmed)) return false;
  // 純ラテンの二名法・属名連結（例「ハシバミ属 Corylus」「Carex sp」）も、
  // 最低限の日本語文字を要求することで弾く
  if (!/[あ-んア-ヶー一-龯]/.test(trimmed)) return false;
  if (/^[A-Z][a-z]+[,\s]+\d{4}/.test(trimmed)) return false;
  return true;
};



const PLANT_PROFILE_FACT_FIELDS = [
  'habit',
  'height',
  'flowerPeriod',
  'distribution',
  'habitat',
  'distinguishingFeatures',
];

const PLANT_PROFILE_INDEX_REQUIRED_FIELDS = [
  'habit',
  'height',
  'flowerPeriod',
  'distribution',
  'habitat',
  'similarTaxa',
  'distinguishingFeatures',
];

// OCRで長音・範囲記号の「～」「-」が漢数字の「一」へ化けた例や、
// 末尾が欠けた「本州（岩手県以）」など、原典照合が必要な既知の破損を除外する。
const PLANT_PROFILE_OCR_CORRUPTION_PATTERNS = [
  /[0-9０-９]\s*一\s*[0-9０-９]/u,
  /以[）)]/u,
  /�/u,
];

/**
 * 原典確認済みで、単独の検索入口として十分な独自情報を持つ植物プロフィールだけを
 * index 対象にする。OCR候補をそのまま公開しないため、形態・花期・分布・生育環境・
 * 類似種・識別形質がすべて揃い、識別欄と本文欄の双方が原PDF目視確認済みのものに限る。
 */
export function isIndexablePlantProfile(profile = {}, detail = {}) {
  const hasSourceEvidence =
    Boolean(cleanString(profile?.source)) &&
    Boolean(cleanString(profile?.page)) &&
    Boolean(cleanString(profile?.printedPage));
  if (!hasSourceEvidence) return false;

  const extractionMethod = cleanString(profile?.extractionMethod);
  const hasIdentificationReview = /識別欄は原PDF画像目視確認/u.test(extractionMethod);
  const hasBodyReview = /本文欄は原PDF画像目視確認/u.test(extractionMethod);
  if (!hasIdentificationReview || !hasBodyReview) return false;

  if (!PLANT_PROFILE_INDEX_REQUIRED_FIELDS.every((field) => cleanString(profile?.[field]))) {
    return false;
  }

  const scientificName = cleanString(profile?.scientificName || detail?.scientificName);
  const family = cleanString(
    profile?.family || detail?.family || detail?.familyName,
  );
  if (!scientificName || !family) return false;

  const auditedText = PLANT_PROFILE_INDEX_REQUIRED_FIELDS
    .map((field) => cleanString(profile?.[field]))
    .join('\n');
  return !PLANT_PROFILE_OCR_CORRUPTION_PATTERNS.some((pattern) => pattern.test(auditedText));
}

export function collectPlantPageNames(hostPlantsMap = {}, plantDetails = {}, additionalPageNames = []) {
  const hostNames = hostPlantsMap instanceof Map
    ? [...hostPlantsMap.keys()]
    : Object.keys(hostPlantsMap || {});
  const profileNames = Object.entries(plantDetails || {})
    // Profile-only plants remain searchable in the SPA through plantDetails.
    // Generate extra static pages only when the original-PDF audit recovered
    // identification content. Indexability is judged separately by
    // isIndexablePlantProfile, so short profiles keep a stable noindex URL.
    // 採集だけの植物も、従来の植物URLを失わない。
    .filter(([, detail]) => detail?.floraOccurrences?.length || detail?.collectionInsects?.length
      || detail?.substrateInsects?.length
      || detail?.ambiguousAliases?.length
      || [detail?.profile, ...(detail?.additionalProfiles || [])]
      .some((profile) => cleanString(profile?.distinguishingFeatures) || profile?.identification?.text))
    .map(([name]) => name);
  return [...new Set([...hostNames, ...profileNames, ...additionalPageNames])]
    .filter(Boolean)
    .sort((left, right) => left.localeCompare(right, 'ja'));
}

const GENUS_JP_CORRECTIONS = new Map([
  ['クロッグ属', 'クロツグ属'],
  ['シマセンプリ属', 'シマセンブリ属'],
  ['センプリ属', 'センブリ属'],
  ['タニウッギ属', 'タニウツギ属'],
  ['ックバネウッギ属', 'ツクバネウツギ属'],
  ['ヒメセンプリ属', 'ヒメセンブリ属'],
]);

const normalizeGenusJp = (value) => {
  const genusJp = cleanString(value);
  return GENUS_JP_CORRECTIONS.get(genusJp) || genusJp;
};

const plantProfileFactScore = (profile) =>
  PLANT_PROFILE_FACT_FIELDS.reduce((score, field) => score + (cleanString(profile?.[field]) ? 1 : 0), 0);

const plantProfileScore = (profile) => {
  const factScore = plantProfileFactScore(profile) * 4;
  const familyScore = cleanString(profile?.family) && cleanString(profile?.familyLatin) ? 2 : 0;
  const taxonScore = ['genus', 'genusJp', 'scientificName'].reduce(
    (score, field) => score + (cleanString(profile?.[field]) ? 1 : 0),
    0,
  );
  return factScore + familyScore + taxonScore;
};

const scientificGenus = (value) => {
  const match = cleanString(value).match(/[A-Za-z][A-Za-z-]*/);
  return match ? match[0].toLowerCase() : '';
};

const profileConflictsWithYlistAlias = (profile, canonical, ylistPlants) => {
  if (!canonical || canonical === profile.name) return false;
  const yDetail = ylistPlants?.[canonical];
  if (!yDetail) return false;
  const profileGenus = scientificGenus(profile.scientificName);
  const ylistGenus = scientificGenus(yDetail.scientificName);
  return Boolean(profileGenus && ylistGenus && profileGenus !== ylistGenus);
};

const familyConflictsWithYlistAlias = (family, canonical, ylistPlants) => {
  const sourceFamily = cleanString(family);
  if (!sourceFamily || !canonical) return false;
  const canonicalFamily = cleanString(ylistPlants?.[canonical]?.familyJp);
  return Boolean(canonicalFamily && canonicalFamily !== sourceFamily);
};

const resolvePlantCanonical = (rawName, family, aliasToCanonical, ylistPlants) => {
  const normalized = normalizePlantNameLite(rawName) || rawName;
  if (!isUnambiguousPlantAlias(normalized)) {
    const canonical = resolveHostPlantHomonym(normalized, family || extractFamilyFromPlantName(rawName));
    return { normalized, canonical, preserveLocalTaxonomy: true };
  }
  const aliasCanonical =
    aliasToCanonical[normalized] ||
    aliasToCanonical[rawName] ||
    '';
  const preserveLocalTaxonomy = familyConflictsWithYlistAlias(family, aliasCanonical, ylistPlants);
  return {
    normalized,
    canonical: preserveLocalTaxonomy ? normalized : (aliasCanonical || normalized),
    preserveLocalTaxonomy,
  };
};

const profileGenusJpSupported = (profile, yDetail) => {
  const genusJp = cleanString(profile?.genusJp);
  if (!genusJp) return true;
  const profileGenus = scientificGenus(profile?.genus);
  const referenceGenus = scientificGenus(yDetail?.scientificName) || scientificGenus(profile?.scientificName);
  return Boolean(!profileGenus || !referenceGenus || profileGenus === referenceGenus);
};

const isBetterPlantProfile = (candidate, current) => {
  if (!current) return true;
  const candidateScore = plantProfileScore(candidate);
  const currentScore = plantProfileScore(current);
  if (candidateScore !== currentScore) return candidateScore > currentScore;
  const candidatePage = Number.parseInt(candidate?.page, 10);
  const currentPage = Number.parseInt(current?.page, 10);
  if (Number.isFinite(candidatePage) && Number.isFinite(currentPage)) {
    return candidatePage < currentPage;
  }
  return false;
};

const compareProfilesForCanonical = (left, right, canonicalName) => {
  const leftExact = left?.name === canonicalName ? 1 : 0;
  const rightExact = right?.name === canonicalName ? 1 : 0;
  if (leftExact !== rightExact) return rightExact - leftExact;

  const scoreDifference = plantProfileScore(right) - plantProfileScore(left);
  if (scoreDifference !== 0) return scoreDifference;

  const leftPage = Number.parseInt(left?.page, 10);
  const rightPage = Number.parseInt(right?.page, 10);
  if (Number.isFinite(leftPage) && Number.isFinite(rightPage) && leftPage !== rightPage) {
    return leftPage - rightPage;
  }
  return cleanString(left?.name).localeCompare(cleanString(right?.name), 'ja');
};

const serializePlantProfile = (profile, canonicalName, includeSourceIdentity = false) => {
  const serialized = {
    source: profile.source,
    page: profile.page,
    habit: profile.habit,
    height: profile.height,
    flowerPeriod: profile.flowerPeriod,
    distribution: profile.distribution,
    habitat: profile.habitat,
    similarTaxa: profile.similarTaxa,
    distinguishingFeatures: profile.distinguishingFeatures,
    printedPage: profile.printedPage,
    genusJp: profile.genusJp,
    extractionMethod: profile.extractionMethod,
    ...(profile.identification && { identification: profile.identification }),
  };
  if (includeSourceIdentity || profile.name !== canonicalName) {
    serialized.sourcePlantName = profile.name;
    serialized.scientificName = profile.scientificName;
    serialized.family = profile.family;
    serialized.familyLatin = profile.familyLatin;
  }
  return serialized;
};

// 各関係の記録は残し、逆引きに載せる昆虫名だけを植物ごとに重複排除する。
function createPlantInsectIndex() {
  const namesByPlant = new Map();
  return {
    add(plantName, insectName) {
      if (!namesByPlant.has(plantName)) namesByPlant.set(plantName, new Set());
      namesByPlant.get(plantName).add(insectName);
    },
    toObject() {
      const index = {};
      for (const [plantName, names] of namesByPlant) {
        index[plantName] = [...names].sort((a, b) => a.localeCompare(b, 'ja'));
      }
      return index;
    },
  };
}

export function buildFlowerVisitPlantDataset(allInsects = [], ylistLite = {}) {
  const flowerVisits = createPlantInsectIndex();
  const aliasToCanonical = unambiguousPlantAliases(ylistLite.aliasToCanonical);
  const ylistPlants = ylistLite.plants || {};

  allInsects.forEach((insect) => {
    const insectName = cleanString(insect?.name || insect?.japaneseName);
    if (!insectName) return;
    const records = Array.isArray(insect?.hostPlantsDetailed) ? insect.hostPlantsDetailed : [];
    records.forEach((record) => {
      if (getPlantRecordRole(record) !== 'flower') return;
      const rawName = cleanString(record?.displayName || record?.name || record?.plant);
      if (!rawName || isSuspiciousPlantName(rawName)) return;
      const { canonical } = resolvePlantCanonical(
        rawName,
        record?.family,
        aliasToCanonical,
        ylistPlants,
      );
      if (!canonical || canonical === '不明') return;
      // 訪花植物も同じメタページ基準でフィルタし、植物一覧・詳細の整合を保つ
      if (!isValidPlantName(canonical)) return;
      flowerVisits.add(canonical, insectName);
    });
  });

  return flowerVisits.toObject();
}

export function normalizePlantProfileRows(rows = []) {
  const bestByName = new Map();
  (rows || [])
    .forEach((row) => {
      const name = cleanString(row?.plant_name);
      if (!name || name === '不明' || isSuspiciousPlantName(name)) return;
      const profile = {
        name,
        scientificName: cleanString(row?.scientific_name),
        family: cleanString(row?.family),
        familyLatin: normalizeLatinTaxonName(row?.family_latin),
        genus: cleanString(row?.genus_scientific),
        genusJp: normalizeGenusJp(row?.genus_jp),
        habit: cleanString(row?.habit),
        height: cleanString(row?.height),
        flowerPeriod: cleanString(row?.flower_period),
        distribution: cleanString(row?.distribution),
        habitat: cleanString(row?.habitat),
        similarTaxa: cleanString(row?.similar_taxa),
        distinguishingFeatures: cleanString(row?.distinguishing_features),
        printedPage: cleanString(row?.printed_page),
        source: cleanString(row?.source),
        page: cleanString(row?.page),
        extractionMethod: cleanString(row?.extraction_method),
        ...(row.identification && { identification: row.identification }),
      };
      if (isBetterPlantProfile(profile, bestByName.get(name))) {
        bestByName.set(name, profile);
      }
    });
  return Array.from(bestByName.values());
}

// The host-only snapshot omits some standard YList names while retaining them
// as aliases of other taxa. These are independently checked 標準 rows from
// 20210514YList_download.csv, not a taxonomy inferred from OCR. The guide's
// headings, not a universal claim about rank/synonymy, define profile identity.
const profileOnlyYListNames = new Map([
  ['オオバコケモモ', 'Vaccinium emarginatum'], // ID 1277; 日本の野生植物 2 p.282 no.4
  ['タカネヒゴタイ', 'Saussurea kaimontana'], // ID 26536; ibid. p.512 no.29
]);

// Distinct standard headings verified from original floras. A historical alias
// used by another taxon remains a search term, never a canonical relation key.
// Keep the source snapshot intact; these are exact display-resolution pairs.
const reviewedStandardNameCollisions = [
  ['オオバスノキ', 'Vaccinium smallii var. smallii', 'スノキ', 'Vaccinium smallii var. glabrum'],
  ['ケヤマハンノキ', 'Alnus hirsuta var. hirsuta', 'ヤマハンノキ', 'Alnus hirsuta var. sibirica'],
  ['エゾノクロウメモドキ', 'Rhamnus japonica var. japonica', 'クロウメモドキ', 'Rhamnus japonica var. decipiens'],
  ['コバノクロウメモドキ', 'Rhamnus japonica var. microphylla', 'クロウメモドキ', 'Rhamnus japonica var. decipiens'],
  ['チシャノキ', 'Ehretia acuminata var. obovata', 'エゴノキ', 'Styrax japonicus'],
  ['ハイノキ', 'Symplocos myrtacea', 'クロバイ', 'Symplocos prunifolia'],
  ['サワアザミ', 'Cirsium yezoense', 'キセルアザミ', 'Cirsium sieboldii'],
  ['チョウジザクラ', 'Cerasus apetala var. tetsuyae', 'フジモドキ', 'Daphne genkwa'],
  ['チゴザサ', 'Isachne globosa', 'シマダケ', 'Pleioblastus variegatus'],
  ['ユウガオ', 'Lagenaria siceraria var. hispida', 'ヨルガオ', 'Ipomoea alba'],
  ['グミモドキ', 'Croton cascarilloides', 'カラサイカチモドキ', 'Prinsepia sinensis'],
];

// The host-only YList snapshot contains seven historical homonyms that
// conflict with substantive, independently verified standard flora headings.
// Exact scientific name, family, printed and physical page must all match;
// do not generalize this to unresolved taxonomic rank/synonym collisions.
const reviewedProfileAliasCollisions = [
  ["タマボウキ", "Asparagus oligoclonos", "タムラソウ", "Serratula insularis", "日本の野生植物 第1巻", "191", "96", "クサスギカズラ科"],
  ["スズメノヒエ", "Paspalum thunbergii", "スズメノヤリ", "Luzula capitata", "日本の野生植物 第1巻", "341", "171", "イネ科"],
  ["ツルソバ", "Persicaria chinensis", "ソバカズラ", "Fallopia convolvulus", "日本の野生植物 第2巻", "172", "87", "タデ科"],
  ["タチガシワ", "Vincetoxicum magnificum", "カシワ", "Quercus dentata", "日本の野生植物 第2巻", "323", "162", "キョウチクトウ科"],
  ["ヤグルマソウ", "Rodgersia podophylla", "ヤグルマギク", "Cyanus segetum", "日本の野生植物 第1巻", "416", "209", "ユキノシタ科"],
  ["ハマガラシ", "Lepidium englerianum", "カキネガラシ", "Sisymbrium officinale", "日本の野生植物 第2巻", "150", "76", "アブラナ科"],
  ["モクタチバナ", "Ardisia sieboldii", "モンタチバナ", "Skimmia japonica f. ovata", "日本の野生植物 第2巻", "237", "119", "サクラソウ科"],
];

const resolveProfileAliases = (lite, profiles) => {
  // Require two substantive, independently named profiles in the same
  // source and two matching species-level YList names. Do not generalize
  // from a spelling difference, an alias alone, or infraspecific ranks.
  const headings = new Map();
  for (const p of profiles) {
    const scientific = lite.plants?.[p.name]?.scientificName || profileOnlyYListNames.get(p.name);
    if (!p.source || !plantProfileFactScore(p) || p.scientificName !== scientific) continue;
    if (!/^[A-Z][a-z-]+ [a-z][a-z-]+$/.test(scientific)) continue;
    headings.set(p.name, p);
  }
  const conflicts = (alias, target) => {
    const a = headings.get(alias);
    const b = headings.get(target);
    return a && b && a.source === b.source && a.scientificName !== b.scientificName
      && scientificGenus(a.scientificName) === scientificGenus(b.scientificName);
  };
  // Both maps are read independently (including when serializing aliases
  // back into plant-details). Never mutate the supplied snapshot.
  const aliasToCanonical = { ...lite.aliasToCanonical };
  for (const [alias, target] of Object.entries(aliasToCanonical)) {
    if (conflicts(alias, target)) delete aliasToCanonical[alias];
  }
  const plants = { ...lite.plants };
  for (const target of headings.keys()) {
    const detail = plants[target];
    if (!Array.isArray(detail?.aliases)) continue;
    const aliases = detail.aliases.filter((alias) => !conflicts(alias, target));
    if (aliases.length !== detail.aliases.length) plants[target] = { ...detail, aliases };
  }
  for (const [name, nameScientific, target, targetScientific] of reviewedStandardNameCollisions) {
    const raw = lite.plants?.[name];
    const oldTarget = lite.plants?.[target];
    // Do not apply a name-only override to a changed or incomplete input.
    if (raw?.scientificName !== nameScientific || oldTarget?.scientificName !== targetScientific
      || lite.aliasToCanonical?.[name] !== target || !oldTarget.aliases?.includes(name)) continue;
    delete aliasToCanonical[name];
    const targetDetail = plants[target];
    plants[target] = {
      ...targetDetail,
      aliases: (targetDetail.aliases || []).filter((alias) => alias !== name),
      ambiguousAliases: [...new Set([...(targetDetail.ambiguousAliases || []), name])],
    };
  }
  // 「エゾクロウメモドキ」はエゾノクロウメモドキの別名。別変種にも
  // 登録されていると、詳細ページの別名検索で先に見つかった方へ飛んでしまう。
  const kuro = plants.クロウメモドキ;
  const ezo = plants.エゾノクロウメモドキ;
  if (kuro?.scientificName === 'Rhamnus japonica var. decipiens'
      && ezo?.scientificName === 'Rhamnus japonica var. japonica'
      && aliasToCanonical.エゾクロウメモドキ === 'エゾノクロウメモドキ'
      && kuro.aliases?.includes('エゾクロウメモドキ') && ezo.aliases?.includes('エゾクロウメモドキ')) {
    plants.クロウメモドキ = {
      ...kuro,
      aliases: kuro.aliases.filter(alias => alias !== 'エゾクロウメモドキ'),
      ambiguousAliases: [...new Set([...(kuro.ambiguousAliases || []), 'エゾクロウメモドキ'])],
    };
  }
  // 日本産蝶類標準図鑑 p.296 はサクノキ（本土）とヤンバルアワブキ（沖縄・八重山）を区別。
  // 日本の野生植物 第1巻 p.393 でも後者はフシノハアワブキの別名。サクノキの
  // 別名欄との重複は検索だけに残し、甲虫の寄主記録を両方に付けない。
  const saku = plants.サクノキ;
  const fushi = plants.フシノハアワブキ;
  if (saku?.scientificName === 'Meliosma hachijoensis'
      && fushi?.scientificName === 'Meliosma arnottiana subsp. oldhamii'
      && saku.familyJp === 'アワブキ科' && fushi.familyJp === 'アワブキ科'
      && aliasToCanonical.ヤンバルアワブキ === 'フシノハアワブキ'
      && saku.aliases?.includes('ヤンバルアワブキ') && fushi.aliases?.includes('ヤンバルアワブキ')) {
    plants.サクノキ = {
      ...saku,
      aliases: saku.aliases.filter(alias => alias !== 'ヤンバルアワブキ'),
      ambiguousAliases: [...new Set([...(saku.ambiguousAliases || []), 'ヤンバルアワブキ'])],
    };
  }
  // The original Std II p167 records シロタエギク, not the distinct
  // シラタエヤグルマギク. Keep the source-literal record and both existing
  // scientific identities; historical Japanese homonym is not a host alias.
  // 川西2024 鹿児島大学教育学部研究紀要自然科学編75:32
  // https://ir.kagoshima-u.ac.jp/record/2000232/files/24359807_v75_p1-33.pdf#page=32
  const jacobaea=lite.plants?.シロタエギク, centaurea=lite.plants?.シラタエヤグルマギク;
  if (jacobaea?.scientificName==='Jacobaea maritima'
      && centaurea?.scientificName==='Centaurea cineraria'
      && jacobaea.familyJp==='キク科' && centaurea.familyJp==='キク科'
      && jacobaea.familyEn==='Asteraceae' && centaurea.familyEn==='Asteraceae'
      && jacobaea.orderJp==='キク目' && centaurea.orderJp==='キク目'
      && jacobaea.orderEn==='ASTERALES' && centaurea.orderEn==='ASTERALES'
      && centaurea.aliases?.includes('シロタエギク')
      && lite.aliasToCanonical?.シロタエギク==='シラタエヤグルマギク') {
    delete aliasToCanonical.シロタエギク;
    plants.シラタエヤグルマギク={...centaurea,aliases:centaurea.aliases.filter(a=>a!=='シロタエギク'),
      ambiguousAliases:[...new Set([...(centaurea.ambiguousAliases||[]),'シロタエギク'])]};
  }
  // Flora II p359 distinguishes the two forms of F. lanuginosa and the
  // independent F. sieboldiana. Protect the literal アオダモ / コバノトネリコ
  // relation, without assigning any records to the nominate ケアオダモ.
  const ao=lite.plants?.アオダモ, ke=lite.plants?.ケアオダモ, maru=lite.plants?.マルバアオダモ;
  const fraxinusIdentity=(p,scientific)=>p?.scientificName===scientific
    && p.familyJp==='モクセイ科' && p.familyEn==='Oleaceae'
    && p.orderJp==='シソ目' && p.orderEn==='LAMIALES';
  const exactAshProfile=(name,scientific)=>profiles.some(p=>p.name===name
    && p.scientificName===scientific && p.family==='モクセイ科'
    && p.source==='日本の野生植物 第2巻' && p.printedPage==='359' && p.page==='180'
    && plantProfileFactScore(p)>0);
  if (fraxinusIdentity(ao,'Fraxinus lanuginosa f. serrata')
      && fraxinusIdentity(ke,'Fraxinus sieboldiana')
      && fraxinusIdentity(maru,'Fraxinus sieboldiana')
      && ao.aliases?.includes('コバノトネリコ')
      && ke.aliases?.includes('アラゲアオダモ') && ke.aliases?.includes('アオダモ')
      && maru.aliases?.includes('ホソバアオダモ')
      && lite.aliasToCanonical?.アオダモ==='ケアオダモ'
      && lite.aliasToCanonical?.コバノトネリコ==='アオダモ'
      && lite.aliasToCanonical?.アラゲアオダモ==='ケアオダモ'
      && lite.aliasToCanonical?.ホソバアオダモ==='マルバアオダモ'
      && exactAshProfile('ケアオダモ','Fraxinus lanuginosa f. lanuginosa')
      && exactAshProfile('マルバアオダモ','Fraxinus sieboldiana')) {
    delete aliasToCanonical.アオダモ;
    plants.ケアオダモ={...ke,scientificName:'Fraxinus lanuginosa f. lanuginosa',
      aliases:ke.aliases.filter(a=>a!=='アオダモ'),
      ambiguousAliases:[...new Set([...(ke.ambiguousAliases||[]),'アオダモ'])]};
  }
  // Flora I p502 separates the cultivated nominal var. lupulus (ホップ)
  // from the wild var. cordifolius (カラハナソウ). The thirteen original
  // literal rows have independent source scopes; never merge the relations.
  const hop=lite.plants?.ホップ, wildHop=lite.plants?.カラハナソウ;
  const exactHumulus=(p,scientific)=>p?.scientificName===scientific
    && p.familyJp==='アサ科' && p.familyEn==='Cannabaceae'
    && p.orderJp==='バラ目' && p.orderEn==='ROSALES';
  if (exactHumulus(hop,'Humulus lupulus var. lupulus')
      && exactHumulus(wildHop,'Humulus lupulus var. cordifolius')
      && hop.aliases?.includes('セイヨウカラハナソウ')
      && wildHop.aliases?.includes('ホップ') && wildHop.aliases?.includes('セイヨウカラハナソウ')
      && lite.aliasToCanonical?.ホップ==='カラハナソウ'
      && lite.aliasToCanonical?.セイヨウカラハナソウ==='ホップ'
      && !lite.plants?.セイヨウカラハナソウ
      && profiles.some(p=>p.name==='カラハナソウ' && p.scientificName==='Humulus lupulus var. cordifolius'
        && p.family==='アサ科' && p.source==='日本の野生植物 第1巻'
        && p.printedPage==='502' && p.page==='252' && plantProfileFactScore(p)>0)) {
    delete aliasToCanonical.ホップ;
    plants.カラハナソウ={...wildHop,aliases:wildHop.aliases.filter(a=>!['ホップ','セイヨウカラハナソウ'].includes(a))};
  }
  for (const [name, scientific, target, targetScientific, source, printedPage, page, family] of reviewedProfileAliasCollisions) {
    const profile = profiles.find((p) => p.name === name && p.scientificName === scientific
      && p.source === source && p.printedPage === printedPage && p.page === page && p.family === family
      && plantProfileFactScore(p) > 0);
    const raw = lite.plants?.[name];
    const oldTarget = lite.plants?.[target];
    if (!profile || (raw && raw.scientificName !== scientific) || oldTarget?.scientificName !== targetScientific
      || lite.aliasToCanonical?.[name] !== target || !oldTarget.aliases?.includes(name)) continue;
    delete aliasToCanonical[name];
    const targetDetail = plants[target];
    plants[target] = {
      ...targetDetail,
      aliases: (targetDetail.aliases || []).filter((alias) => alias !== name),
      ambiguousAliases: [...new Set([...(targetDetail.ambiguousAliases || []), name])],
    };
  }
  return { ...lite, plants, aliasToCanonical };
};

function createPlantDetailStore() {
  const plantDetailsRaw = {};
  const ensureDetail = (name) => {
    if (!plantDetailsRaw[name]) {
      plantDetailsRaw[name] = {
        family: '',
        familyName: '',
        familyLatin: '',
        order: '',
        orderLatin: '',
        scientificName: '',
        genus: '',
        profile: null,
        profiles: [],
        profileHasFacts: false,
        preserveProfileTaxonomy: false,
        preserveAliasTaxonomy: false,
        aliases: new Set(),
      };
    }
    return plantDetailsRaw[name];
  };
  return { plantDetailsRaw, ensureDetail };
}

function indexInsectPlants(allInsects, { ensureDetail, aliasToCanonical, ylistPlants }) {
  const hosts = createPlantInsectIndex();
  const deadLeaves = createPlantInsectIndex();
  const collections = createPlantInsectIndex();
  const substrates = createPlantInsectIndex();
  const collectionTypes = new Map();
  const ownerNameCounts = new Map();
  for (const insect of allInsects) {
    const name = cleanString(insect?.name || insect?.japaneseName);
    if (name) ownerNameCounts.set(name, (ownerNameCounts.get(name) || 0) + 1);
  }

  allInsects.forEach((insect) => {
    const insectName = cleanString(insect?.name || insect?.japaneseName);
    if (!insectName) return;
    const detailedPlants = Array.isArray(insect?.hostPlantsDetailed)
      ? insect.hostPlantsDetailed
      : [];

    detailedPlants.forEach((hostPlant) => {
      const rawName = cleanString(hostPlant?.name);
      const role = getPlantRecordRole(hostPlant);
      const namedSubstrate = isNamedSubstrateEvidence(hostPlant);
      if (namedSubstrate && (insect.id !== 'species-0910'
        || ownerNameCounts.get(insectName) !== 1 || role !== 'other')) {
        throw new Error('Named substrate evidence requires its exact unique nonfeeding owner');
      }
      if (role === 'other' && !namedSubstrate) return;
      if (!rawName || isSuspiciousPlantName(rawName)) return;
      const { normalized, canonical, preserveLocalTaxonomy } = resolvePlantCanonical(
        rawName,
        hostPlant?.family,
        aliasToCanonical,
        ylistPlants,
      );
      // 正規化後の表示名がメタページ基準で無効なら、植物データセットに載せない
      // （SPA一覧・詳細に出るがメタページが無く外部から404、を防ぐ）
      if (!isValidPlantName(canonical)) return;
      const detail = ensureDetail(canonical);
      if (preserveLocalTaxonomy) {
        detail.preserveAliasTaxonomy = true;
      }
      if (hostPlant.family && hostPlant.family !== '不明') {
        detail.family = detail.family && detail.family !== '不明' ? detail.family : hostPlant.family;
        detail.familyName = detail.familyName || hostPlant.family;
      }
      if (rawName === canonical || isUnambiguousPlantAlias(rawName)) detail.aliases.add(rawName);
      if (!preserveLocalTaxonomy && canonical !== normalized) {
        detail.aliases.add(normalized);
        if (!aliasToCanonical[normalized]) aliasToCanonical[normalized] = canonical;
      }
      if (!preserveLocalTaxonomy && rawName !== canonical && !aliasToCanonical[rawName]) {
        aliasToCanonical[rawName] = canonical;
      }
      if (namedSubstrate) substrates.add(canonical, insectName);
      if (role === 'deadLeaf') deadLeaves.add(canonical, insectName);
      if (role === 'collection') {
        collections.add(canonical, insectName);
        if (!collectionTypes.has(canonical)) collectionTypes.set(canonical, new Set());
        const type = cleanString(hostPlant.observationType);
        if (type) collectionTypes.get(canonical).add(type);
      }
      if (role === 'host') hosts.add(canonical, insectName);
    });
  });
  return {
    hostPlantsMap: hosts.toObject(),
    deadLeafPlants: deadLeaves.toObject(),
    collectedInsects: collections.toObject(),
    substrateInsects: substrates.toObject(),
    collectionTypes,
  };
}

function attachPlantProfiles(plantProfiles, { ensureDetail, aliasToCanonical, ylistPlants }) {
  plantProfiles.forEach((profile) => {
    const profileHasFacts = plantProfileFactScore(profile) > 0;
    if (!profileHasFacts) return;
    // If the profile name itself is a YList key, keep that exact taxon. Some
    // names are both accepted species-level entries and aliases of an
    // infraspecific entry (for example ゴヨウマツ → ヒメコマツ). Sending an
    // original-PDF profile through the alias map would hide it from the page
    // whose source heading actually bears that name.
    const aliasCanonical = ylistPlants[profile.name]
      ? profile.name
      : (
        aliasToCanonical[profile.name] ||
        aliasToCanonical[normalizePlantNameLite(profile.name)] ||
        profile.name
      );
    const preserveProfileTaxonomy = profileConflictsWithYlistAlias(profile, aliasCanonical, ylistPlants);
    const canonical = preserveProfileTaxonomy ? profile.name : aliasCanonical;
    const yDetailForProfile = preserveProfileTaxonomy
      ? ylistPlants[profile.name]
      : (ylistPlants[canonical] || ylistPlants[profile.name]);
    const detail = ensureDetail(canonical);
    if (preserveProfileTaxonomy) {
      detail.preserveProfileTaxonomy = true;
    }
    detail.family = profile.family || (detail.family && detail.family !== '不明' ? detail.family : '');
    detail.familyName = profile.family || detail.familyName || detail.family;
    detail.familyLatin = normalizeLatinTaxonName(profile.familyLatin || detail.familyLatin || '');
    detail.scientificName = detail.scientificName || profile.scientificName;
    const profileLatinGenus = profile.scientificName
      ? profile.scientificName.split(/\s+/)[0] || ''
      : '';
    detail.genus =
      detail.genus ||
      profileLatinGenus ||
      profile.genus;
    detail.aliases.add(profile.name);
    if (canonical !== profile.name && !aliasToCanonical[profile.name]) {
      aliasToCanonical[profile.name] = canonical;
    }
    detail.profiles.push({
      ...profile,
      genusJp: profileGenusJpSupported(profile, yDetailForProfile) ? profile.genusJp : '',
    });
    detail.profileHasFacts = true;
  });
}

function attachFloraOccurrences(floraOccurrences, { plantDetailsRaw, ensureDetail }) {
  // 調査記録は完全一致で紐付け、未収録種には文献の学名で独立ページを作る。
  for (const row of floraOccurrences) {
    const name = cleanString(row.plant_name);
    if (!isValidPlantName(name) || !isUnambiguousPlantAlias(name)) continue;
    const scientificName = cleanString(row.scientific_name);
    if (!Object.hasOwn(plantDetailsRaw, name) && !scientificName) continue;
    const record = {
      id: cleanString(row.record_id),
      locality: cleanString(row.locality),
      date: cleanString(row.collection_date) || cleanString(row.survey_year),
      basis: cleanString(row.basis),
      sourceName: cleanString(row.source_plant_name),
      catalogNumber: cleanString(row.specimen_catalog_number),
      supplementaryUrl: /^https?:\/\//.test(row.supplementary_source_url) ? row.supplementary_source_url : '',
      collector: cleanString(row.collector),
      number: cleanString(row.collection_number),
      herbarium: cleanString(row.herbarium),
      citation: [row.reference, row.printed_page && `p. ${row.printed_page}`].filter(Boolean).join(' '),
      url: cleanString(row.source_url),
    };
    if (!record.id || !record.locality || !record.date || !record.citation || !/^https?:\/\//.test(record.url)) continue;
    const isNew = !Object.hasOwn(plantDetailsRaw, name);
    const detail = ensureDetail(name);
    if (isNew) detail.preserveAliasTaxonomy = true;
    if (!detail.scientificName) detail.scientificName = scientificName;
    if (!detail.genus && scientificName) detail.genus = scientificName.split(/\s+/)[0];
    (detail.floraOccurrences ??= []).push(record);
  }
}

function applyYListTaxonomy({ plantDetailsRaw, aliasToCanonical, ylistPlants }) {
  Object.entries(plantDetailsRaw).forEach(([name, detail]) => {
    const preserveLocalTaxonomy = detail.preserveProfileTaxonomy || detail.preserveAliasTaxonomy;
    const canonical = preserveLocalTaxonomy ? name : (aliasToCanonical[name] || name);
    const yDetail = preserveLocalTaxonomy
      ? ylistPlants[name]
      : (ylistPlants[canonical] || ylistPlants[name]);
    if (yDetail) {
      detail.family = yDetail.familyJp || detail.family || '';
      detail.familyName = yDetail.familyJp || detail.familyName || detail.family;
      detail.familyLatin = normalizeLatinTaxonName(yDetail.familyEn || detail.familyLatin || '');
      detail.order = yDetail.orderJp || detail.order || '';
      detail.orderLatin = normalizeLatinTaxonName(yDetail.orderEn || detail.orderLatin || '');
      const scientificName = yDetail.scientificName || detail.scientificName || '';
      detail.scientificName = scientificName || detail.scientificName || '';
      if (scientificName) {
        detail.genus = scientificName.split(/\s+/)[0] || '';
      }
      // These historic homonyms are discoverable by search but may not be
      // used for relationships, canonical aliases, route redirects or images.
      if (yDetail.ambiguousAliases?.length) detail.ambiguousAliases = yDetail.ambiguousAliases;
      (yDetail.aliases || []).forEach((alias) => {
        const trimmedAlias = cleanString(alias);
        if (!trimmedAlias || !isUnambiguousPlantAlias(trimmedAlias)) return;
        detail.aliases.add(trimmedAlias);
        if (!aliasToCanonical[trimmedAlias]) aliasToCanonical[trimmedAlias] = canonical;
      });
    }
    detail.aliases.add(name);
    if (!preserveLocalTaxonomy && !aliasToCanonical[name]) aliasToCanonical[name] = canonical;
  });
}

function serializePlantDetails(plantDetailsRaw, collectedInsects, collectionTypes, substrateInsects) {
  // 少数の採集記録を既存の植物詳細に付随させ、別ファイル取得や既存逆引きの
  // 誤用を避ける。種別の証拠本文は既存の昆虫詳細レコードに残す。
  const plantDetails = {};
  Object.entries(plantDetailsRaw).forEach(([name, detail]) => {
    const aliases = Array.from(detail.aliases)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, 'ja'));
    const sortedProfiles = (detail.profiles || [])
      .slice()
      .sort((left, right) => compareProfilesForCanonical(left, right, name));
    const primaryProfile = sortedProfiles[0]
      ? serializePlantProfile(sortedProfiles[0], name)
      : null;
    const additionalProfiles = sortedProfiles
      .slice(1)
      .map((profile) => serializePlantProfile(profile, name, true));
    plantDetails[name] = {
      name,
      family: detail.family || detail.familyName || '',
      familyName: detail.familyName || detail.family || '',
      familyLatin: detail.familyLatin || '',
      order: detail.order || '',
      orderLatin: detail.orderLatin || '',
      scientificName: detail.scientificName || '',
      genus: detail.genus || '',
      profile: primaryProfile,
      ...(detail.floraOccurrences ? { floraOccurrences: detail.floraOccurrences } : {}),
      ...(collectedInsects[name]?.length ? { collectionInsects: collectedInsects[name] } : {}),
      ...(substrateInsects[name]?.length ? { substrateInsects: substrateInsects[name] } : {}),
      ...([...(collectionTypes.get(name) || [])].some(type => type !== '採集植物')
        ? { collectionObservationTypes: [...collectionTypes.get(name)].sort() } : {}),
      ...(additionalProfiles.length > 0 ? { additionalProfiles } : {}),
      aliases,
      ...(detail.ambiguousAliases?.length ? { ambiguousAliases: detail.ambiguousAliases } : {}),
    };
  });
  return plantDetails;
}

export function buildHostPlantDataset(allInsects = [], ylistLite = {}, plantProfilesInput = [], floraOccurrences = [], retainedAccounts = []) {
  const plantProfiles = normalizePlantProfileRows(plantProfilesInput);
  const resolvedYList = resolveProfileAliases(ylistLite, plantProfiles);
  const context = {
    ...createPlantDetailStore(),
    aliasToCanonical: unambiguousPlantAliases(resolvedYList.aliasToCanonical),
    ylistPlants: resolvedYList.plants,
  };

  // 後続の処理は前段で追加した別名と分類の保持フラグを参照するため、順序を保つ。
  const { hostPlantsMap, deadLeafPlants, collectedInsects, collectionTypes, substrateInsects } = indexInsectPlants(allInsects, context);
  attachPlantProfiles(plantProfiles, context);
  attachFloraOccurrences(floraOccurrences, context);
  for (const [name, scientific] of retainedAccounts) {
    if (context.ylistPlants[name]?.scientificName === scientific) context.ensureDetail(name);
  }
  // The old published シマダケ page existed solely because two raw チゴザサ
  // host rows were routed to it. Keep that already-published valid taxon's URL
  // and search identity without inventing a profile or any relationship.
  // Do not create new taxonomy-only pages for the other unrepresented aliases.
  if (context.plantDetailsRaw.チゴザサ
    && context.ylistPlants.シマダケ?.ambiguousAliases?.includes('チゴザサ')) {
    context.ensureDetail('シマダケ');
  }
  // ヒメアミメエダシャクへの誤帰属を取り下げても、植物そのものの
  // 掲載済みページと種別の識別文は残す。寄主関係は生成しない。
  if (context.ylistPlants.セイヨウヒキヨモギ?.scientificName === 'Bellardia viscosa') {
    context.ensureDetail('セイヨウヒキヨモギ');
  }
  // 「カシューナッツ類」はムラマツカノコの国外記録。種の旧ページや
  // 形態の出典は残すが、このグループの寄主記録を種に割り当てない。
  if (context.plantDetailsRaw.カシューナッツ類 && !context.plantDetailsRaw.カシューナッツ) {
    const cashew = context.ensureDetail('カシューナッツ');
    cashew.family = 'ウルシ科';
    cashew.aliases.add('カシューナッツ');
  }
  // 「ノボリフジ」の記録を一つの種に限定しない。旧転送先の識別文は残す。
  if (context.plantDetailsRaw.ノボリフジ &&
      context.ylistPlants.キバナハウチワマメ?.ambiguousAliases?.includes('ノボリフジ')) {
    context.ensureDetail('キバナハウチワマメ');
  }
  // シラタエヤグルマギク is a published independent zero-record profile
  // entrance, not an implicit host of the original Japanese literal.
  if (context.plantDetailsRaw.シロタエギク
    && context.ylistPlants.シラタエヤグルマギク?.ambiguousAliases?.includes('シロタエギク')
    && context.ylistPlants.シラタエヤグルマギク?.scientificName==='Centaurea cineraria') {
    context.ensureDetail('シラタエヤグルマギク');
  }
  applyYListTaxonomy(context);

  return {
    resolvedYList,
    hostPlantsMap,
    deadLeafPlants,
    plantDetails: serializePlantDetails(context.plantDetailsRaw, collectedInsects, collectionTypes, substrateInsects),
    aliasToCanonical: context.aliasToCanonical,
  };
}
