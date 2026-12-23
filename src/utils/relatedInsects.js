import { getPlantRecordRole } from './flowerVisitPlants.js';
import { cleanPlantName, isCollectionPlantRecord } from './hostResource.js';
import { normalizePlantKey, isUnambiguousPlantAlias } from './plantNameUtils.js';
import { buildPlantCanonicalMaps } from './plantListMerge.js';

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

// The reverse map stores display names, not IDs. For homonymous insects, use
// the already loaded host evidence to avoid choosing an unrelated first ID.
// A name with no proved matching candidate remains visible without a link.
export function resolveRelatedInsectGroups(groups, insects, plantDetails = {}, currentId = null) {
  if (!Object.keys(groups || {}).length) return {};
  const byName = new Map();
  for (const insect of insects || []) {
    if (!byName.has(insect.name)) byName.set(insect.name, []);
    byName.get(insect.name).push(insect);
  }
  const maps = buildPlantCanonicalMaps(plantDetails);
  const plantKey = (name) => {
    const base = name.match(/^([^の]+)の/)?.[1] || name;
    const key = normalizePlantKey(base);
    if (!isUnambiguousPlantAlias(base) || !isUnambiguousPlantAlias(key)) return key;
    return maps.aliasToCanonical.get(base) || maps.aliasToCanonical.get(key) || maps.normalizedToCanonical.get(key) || key;
  };
  const hostKeysById = new Map();
  const hostKeys = (insect) => {
    if (!hostKeysById.has(insect.id)) hostKeysById.set(insect.id, new Set(getDetailHostNames(insect).map(plantKey)));
    return hostKeysById.get(insect.id);
  };
  return Object.fromEntries(Object.entries(groups || {}).flatMap(([plant, names]) => {
    const result = [];
    const seen = new Set();
    const target = plantKey(plant);
    for (const name of names) {
      const candidates = byName.get(name) || byName.get(name.replace(/類$/, '')) || [];
      if (!candidates.length) continue;
      const disambiguated = candidates.length > 1;
      const matched = disambiguated ? candidates.filter(insect => hostKeys(insect).has(target)) : candidates;
      if (disambiguated && !matched.length) {
        result.push({ name, insect: null, disambiguated });
      }
      for (const insect of matched) {
        if (insect.id === currentId || seen.has(insect.id)) continue;
        seen.add(insect.id);
        result.push({ name, insect, disambiguated });
      }
    }
    return result.length ? [[plant, result]] : [];
  }));
}

export function groupResolvedRelatedCards(entries, getImageCandidates) {
  const withPhoto = [];
  const withoutPhoto = [];
  for (const entry of entries) {
    const candidates = entry.insect ? getImageCandidates(entry.insect) : [];
    if (candidates.length) withPhoto.push({ ...entry, candidates });
    else withoutPhoto.push(entry);
  }
  return { withPhoto, withoutPhoto };
}
