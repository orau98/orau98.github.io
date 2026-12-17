import { getPlantRecordRole } from './flowerVisitPlants.js';
import { cleanPlantName, isCollectionPlantRecord } from './hostResource.js';

function uniquePlantNames(values) {
  const names = values.map((value) => cleanPlantName(String(value || '')));
  return [...new Set(names.filter((name) => name && name !== '不明'))];
}

// 植物索引との照合には表示名よりも記録の名前を使う。
export function getDetailHostNames(insect) {
  if (!insect) return [];
  if (Array.isArray(insect.hostPlantsDetailed)) {
    const names = uniquePlantNames(insect.hostPlantsDetailed
      .filter((record) => getPlantRecordRole(record) === 'host')
      .map((record) => record.name));
    // 旧配列に採集植物が混ざった配信物でも、詳細が採集を示す場合は復活させない。
    if (names.length || insect.hostPlantsDetailed.some(isCollectionPlantRecord)) return names;
  }
  const hosts = insect.hostPlants;
  if (Array.isArray(hosts)) return uniquePlantNames(hosts);
  return typeof hosts === 'string' ? uniquePlantNames(hosts.split(/[;；、,]/)) : [];
}

export function groupRelatedInsects(plantNames, hostPlants, currentName) {
  const groups = new Map();
  for (const plant of plantNames) {
    // 「フジの花蕾」と「フジ」を同じ欄に、記録の登場順でまとめる。
    const base = plant.match(/^([^の]+)の/)?.[1] || plant;
    const keys = plant === base ? [plant] : [plant, base];
    for (const key of keys) {
      for (const name of hostPlants[key] || []) {
        if (name === currentName) continue;
        if (!groups.has(base)) groups.set(base, new Set());
        groups.get(base).add(name);
      }
    }
  }
  return Object.fromEntries([...groups].map(([plant, names]) => [plant, [...names]]));
}

// 同名の種がある場合、従来の配列検索と同じく先頭のレコードを使う。
export function indexInsectsByName(insects) {
  const byName = new Map();
  for (const insect of insects) {
    if (!byName.has(insect.name)) byName.set(insect.name, insect);
  }
  return byName;
}

export function groupByPhoto(names, byName, getImageCandidates) {
  const withPhoto = [];
  const withoutPhoto = [];
  for (const name of names) {
    const insect = byName.get(name) || byName.get(name.replace(/類$/, ''));
    if (!insect) continue;
    const candidates = getImageCandidates(insect);
    if (candidates.length) withPhoto.push({ name, insect, candidates });
    else withoutPhoto.push({ name, insect });
  }
  return { withPhoto, withoutPhoto };
}
