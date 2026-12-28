// data-lite に載せる昆虫・食草・植物のデータを、1件ずつの形に整えて配信ファイルの単位に分ける。
// ファイルの読み書きと警告の表示は scripts/build-data-lite.mjs が行う。
import { getPlantRecordRole } from '../../src/utils/flowerVisitPlants.js';
import { isNamedDeadLeafRecord } from '../../src/utils/hostResource.js';
import { isNamedSubstrateEvidence } from '../../src/utils/sourceNonfeedingEvidence.js';
import { getInsectSeasonText, isEmergenceNote } from '../../src/utils/insectDetailNotes.js';
import { getReservedInsectRouteOwner } from '../../src/utils/insectScientificName.js';
import { INSECT_COLLECTION_KEYS } from '../../src/utils/siteTaxonomy.js';
import { chooseBucketCount, getRecordBucketIndex, normalizeRecordKey } from '../../src/utils/speciesRecordKey.js';
import { cleanString, isPlantHostRecord, isSuspiciousPlantName, isValidPlantName } from './dataLiteBuilders.mjs';

// 食草の行を、昆虫側の食性記録に使う行と植物インデックスに使う行へ分ける。
// skipped は警告に出す理由別の件数。1行を複数の理由で数えることがあり、植物名の分かる枯れ葉の行は
// nonPlantResource に数えるが、植物インデックスには残す。
export function partitionHostplantRows(rows) {
  const insectRows = rows.filter(
    (row) => !isSuspiciousPlantName(row?.plant_name) || !isPlantHostRecord(row),
  );
  const plantRows = rows.filter(
    (row) =>
      !isSuspiciousPlantName(row?.plant_name) &&
      (isPlantHostRecord(row) || isNamedDeadLeafRecord(row)),
  );
  // 植物インデックス（一覧カード・植物ページの母集団）はメタページ生成と同じ
  // isValidPlantName 基準で厳格にフィルタし、「SPAには出るがメタページが無く
  // 外部からは404」という不整合（栽培◯◯・純ラテン属名・文章断片等）を防ぐ。
  const plantIndexRows = plantRows.filter((row) => isValidPlantName(row?.plant_name));
  return {
    insectRows,
    plantIndexRows,
    skipped: {
      suspicious: rows.filter((row) => isSuspiciousPlantName(row?.plant_name)).length,
      nonPlantResource: rows.filter((row) => !isPlantHostRecord(row)).length,
      invalidPlantName: plantRows.length - plantIndexRows.length,
    },
  };
}

// 同じ分類に同名の種が複数あるときは、和名のURLでは1種に決まらないため id を routeName にする。
// 渡された記録を書き換える。
export function assignInsectRouteNames(collections) {
  const insectRouteNameCounts = new Map();
  for (const key of INSECT_COLLECTION_KEYS) {
    for (const insect of collections[key] || []) {
      const name = String(insect?.name || '').trim();
      const type = String(insect?.type || key).trim();
      if (!name) continue;
      const countKey = `${type}:${name}`;
      insectRouteNameCounts.set(countKey, (insectRouteNameCounts.get(countKey) || 0) + 1);
    }
  }
  for (const key of INSECT_COLLECTION_KEYS) {
    for (const insect of collections[key] || []) {
      const name = String(insect?.name || '').trim();
      const countKey = `${insect?.type || key}:${name}`;
      insect.routeName ||= name && insectRouteNameCounts.get(countKey) > 1 ? insect.id : '';
    }
  }
}

// Full records remain the compatibility/detail payload. The explorer uses the
// separate catalog payload below so it does not parse literature notes and
// detailed host records for every species on first view.
export const toDetailRecord = (i) => ({
  id: i.id,
  name: i.name,
  routeName: i.routeName || '',
  scientificName: i.scientificName,
  scientificFilename: i.scientificFilename || '',
  alternativeNames: i.alternativeNames || '',
  synonyms: i.synonyms || '',
  type: i.type,
  classification: i.classification || {},
  hostPlants: Array.isArray(i.hostPlants) ? i.hostPlants.slice() : [],
  hostPlantsDetailed: Array.isArray(i.hostPlantsDetailed) ? i.hostPlantsDetailed : [],
  generalNotes: Array.isArray(i.generalNotes) ? i.generalNotes : [],
  emergenceTimeDetailed: Array.isArray(i.emergenceTimeDetailed) ? i.emergenceTimeDetailed : [],
  notes: i.notes || '',
  emergenceTime: i.emergenceTime || '',
  _detail: true,
});

// A plant page must render non-feeding labels and citations identically when
// the full static record is replaced by the lightweight catalog. Do not copy
// general notes or host details into the catalog.
const compactCollectionRecords = (i) => (i.hostPlantsDetailed || [])
  .filter(record => getPlantRecordRole(record) === 'collection')
  .map(({ name, observationType, reference }) => ({ name, observationType, reference }));

const compactNamedSubstrateRecords = (i) => (i.hostPlantsDetailed || [])
  .filter(isNamedSubstrateEvidence)
  .map(({ recordId, name, family, plantPart, lifeStage, observationType, reference, notes,
    resourceType, sourceNonfeedingEvidence, namedSubstrateEvidence }) => ({
    recordId, name, family, plantPart, lifeStage, observationType, reference, notes,
    resourceType, sourceNonfeedingEvidence, namedSubstrateEvidence,
  }));

export const toCatalogRecord = (i) => {
  const collectionRecords = compactCollectionRecords(i);
  const substrateRecords = compactNamedSubstrateRecords(i);
  return {
  id: i.id,
  name: i.name,
  routeName: i.routeName || '',
  scientificName: i.scientificName,
  scientificFilename: i.scientificFilename || '',
  alternativeNames: i.alternativeNames || '',
  synonyms: i.synonyms || '',
  type: i.type,
  classification: i.classification || {},
  hostPlants: Array.isArray(i.hostPlants) ? i.hostPlants.slice() : [],
  deadLeafPlants: Array.from(new Set((i.hostPlantsDetailed || [])
    .filter((record) => getPlantRecordRole(record) === 'deadLeaf').map((record) => record.name))),
  flowerVisitPlants: Array.from(new Set(
    (Array.isArray(i.hostPlantsDetailed) ? i.hostPlantsDetailed : [])
      .filter((record) => record?.isFlowerVisit === true)
      .map((record) => record.displayName || record.name || '')
      .filter(Boolean),
  )),
  ...(collectionRecords.length ? { collectionRecords } : {}),
  ...(substrateRecords.length ? { substrateRecords } : {}),
  notes: i.notes || '',
  emergenceTime: getInsectSeasonText(i),
  _detail: false,
  };
};

// 詳細ページ用: 1種ずつの完全データを小さなバケットに分けて置く。
// 詳細ページは分類まるごと（蛾は9MB）ではなく、その種が入ったバケット1つだけを読む。
// キーはURLに現れる id / routeName / name。同じ分類内で同名が複数ある名前は
// null（=曖昧）にして、ブラウザ側は従来どおり分類の完全データへフォールバックする。
export function buildSpeciesBuckets(records) {
  const bucketCount = chooseBucketCount(records.length);
  const byId = new Map(records.map((record) => [record.id, record]));
  const owners = new Map();
  records.forEach((record) => {
    new Set([record.id, record.routeName, record.name].map(normalizeRecordKey).filter(Boolean))
      .forEach((routeKey) => {
        const reservedId = getReservedInsectRouteOwner(record.type,routeKey);
        if (reservedId && record.id !== reservedId && byId.has(reservedId)) return;
        if (!owners.has(routeKey)) owners.set(routeKey, record.id);
        else if (owners.get(routeKey) !== record.id) owners.set(routeKey, null);
      });
  });
  const buckets = Array.from({ length: bucketCount }, () => ({ keys: {}, records: {} }));
  owners.forEach((id, routeKey) => {
    const bucket = buckets[getRecordBucketIndex(routeKey, bucketCount)];
    bucket.keys[routeKey] = id;
    if (id) bucket.records[id] = byId.get(id);
  });
  return buckets;
}

const repairScientificBinomial = (name) => {
  if (!name || typeof name !== 'string') return name || '';
  const trimmed = name.trim();
  if (!trimmed) return trimmed;
  if (trimmed.includes(' ')) return trimmed;
  const match = trimmed.match(/^([A-Z][a-z]+)([a-z-]{3,})(.*)$/);
  if (match) return `${match[1]} ${match[2]}${match[3] || ''}`.trim();
  return trimmed;
};

const fixScientificNames = (records = []) => records.map(item => ({
  ...item,
  scientificName: repairScientificBinomial(item.scientificName)
}));

const isUsableEmergenceNote = (note) => {
  const content = cleanString(note?.content);
  return Boolean(content) && content !== '不明' && isEmergenceNote(cleanString(note.type), content);
};

const fillEmergenceFromNotes = (records = []) => records.map(item => {
  if (!item) return item;
  if (item.emergenceTime && item.emergenceTime !== '不明') return item;
  const note = (item.generalNotes || []).find(isUsableEmergenceNote);
  if (note && note.content) {
    return {
      ...item,
      emergenceTime: note.content,
      emergenceTimeSource: note.reference || item.emergenceTimeSource || '',
      emergenceTimeDescription: note.page ? `p.${note.page}` : (item.emergenceTimeDescription || '')
    };
  }
  return item;
});

// 全データ（full-dataset.json）と植物側の集計に使う昆虫の記録。
// 学名の空白の抜けと、備考にしか書かれていない発生時期を補う。
export const processInsects = (records = []) => fillEmergenceFromNotes(fixScientificNames(records));

// 画面用の植物詳細は、容量の半分以上を占める『日本の野生植物』プロフィール本文を
// 別ファイル（バケット）へ出し、本文の代わりに「バケット番号+1」（真値の数値）を置く。
// plant-details.json 本体はメタページ・サイトマップ生成が使うのでそのまま残す。
export function splitPlantProfiles(plantDetails) {
  const profileEntries = Object.entries(plantDetails)
    .filter(([, detail]) => detail?.profile && typeof detail.profile === 'object');
  const profileBucketCount = chooseBucketCount(profileEntries.length, 20);
  const profileBuckets = Array.from({ length: profileBucketCount }, () => ({}));
  const plantDetailsLite = {};
  Object.entries(plantDetails).forEach(([name, detail]) => {
    if (detail?.profile && typeof detail.profile === 'object') {
      const bucketIndex = getRecordBucketIndex(name, profileBucketCount);
      profileBuckets[bucketIndex][name] = detail.profile;
      plantDetailsLite[name] = { ...detail, profile: bucketIndex + 1 };
    } else {
      plantDetailsLite[name] = detail;
    }
  });
  return { plantDetailsLite, profileBuckets, profileCount: profileEntries.length };
}
