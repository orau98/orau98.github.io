import { getPlantRecordRole } from './flowerVisitPlants.js';
import { cleanPlantName } from './hostResource.js';
import { matchesSearchQuery } from './searchQuery.js';

// 昆虫カード（一覧・コンパクト表示）で使う食草/訪花の表示用データ整形。
// MothList と MothListItem の双方から参照するため独立モジュールに置く。

// カード上で食草/訪花名を何件まで出すか（超過分は「他N種」に集約してカード高を揃える）
export const CARD_PLANT_PREVIEW_CAP = 6;

const filterUnknownPlantNames = (names = []) => {
  const hasSpecific = names.some((name) => name && name !== '不明');
  return hasSpecific ? names.filter((name) => name !== '不明') : names;
};

export const buildPlantDisplayData = (moth) => {
  let hostNames = [];
  let flowerNames = [];

  if (Array.isArray(moth?.hostPlantsDetailed) && moth.hostPlantsDetailed.length > 0) {
    moth.hostPlantsDetailed.forEach((record) => {
      const role = getPlantRecordRole(record);
      if (role !== 'host' && role !== 'flower') return;
      const raw = record.displayName || record.name || '';
      const cleaned = cleanPlantName(String(raw).trim());
      if (!cleaned) return;
      if (role === 'flower') {
        flowerNames.push(cleaned);
      } else {
        hostNames.push(cleaned);
      }
    });
  } else if (moth?.hostPlants) {
    if (typeof moth.hostPlants === 'string') {
      hostNames = moth.hostPlants
        .split(/[;；、,]/)
        .map((plant) => cleanPlantName(plant.trim()))
        .filter(Boolean);
    } else if (Array.isArray(moth.hostPlants)) {
      hostNames = moth.hostPlants
        .map((plant) => cleanPlantName(String(plant || '').trim()))
        .filter(Boolean);
    }
  }

  if (Array.isArray(moth?.flowerVisitPlants)) {
    flowerNames.push(
      ...moth.flowerVisitPlants
        .map((plant) => cleanPlantName(String(plant || '').trim()))
        .filter(Boolean),
    );
  }

  return {
    hostNames: [...new Set(filterUnknownPlantNames(hostNames))],
    flowerNames: [...new Set(filterUnknownPlantNames(flowerNames))],
  };
};

/**
 * 検索語に当てはまる植物を先頭へ出す（ぴったり一致 → 一部が一致）。それ以外は元の記録順のまま。
 * plants: [{ name: 図鑑での植物名, label: 画面に出す名前 }]。query は parseSearchQuery の結果（検索していなければ null）
 */
export const orderPlantsByQuery = (plants, query) => {
  if (!query || plants.length < 2) return plants;
  const terms = [query.compact, ...query.tokens].flat();
  const getRank = ({ name, label }) => {
    const fields = [name, label].map((value) => String(value || '').toLowerCase());
    if (fields.some((field) => terms.includes(field))) return 0;
    return matchesSearchQuery(query, fields, 'any') ? 1 : 2;
  };
  return plants
    .map((plant) => ({ plant, rank: getRank(plant) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ plant }) => plant);
};
