// 「どの昆虫がどの植物を食草・訪花に使うか」を、種の記録と訪花データから集める。
// 関係図のノードと線も、選んだ種の「関係する種」も、ここの結果から作る。
import { isFlowerVisitRecord } from './flowerVisitPlants.js';
import { getFoodWebPlantRole } from './foodWebRelations.js';

// 図の中で同じ植物かどうかを見るための名前。括弧の注記をすべて除き、「〜の花」のような部位も落とす。
// plantNameUtils の normalizePlantName は科名以外の注記を残し「○○科の」も外すので、ここでは使わない
export const normalizeNetworkPlantName = (name = '') =>
  name
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/の(花|実|葉|枝|茎|根|蕾).*/, '')
    .trim();

const matchesPlantName = (plantName, targetName) => {
  if (!plantName || !targetName) return false;
  if (plantName === targetName) return true;
  return normalizeNetworkPlantName(plantName) === normalizeNetworkPlantName(targetName);
};

// 植物名をキーにした一覧は、元の名前と正規化した名前のどちらでも引く
const plantNameKeys = (plantName) =>
  [...new Set([plantName, normalizeNetworkPlantName(plantName)].filter(Boolean))];

// 名前の一覧は、配列のほか区切り文字でつないだ1つの文字列のこともある
const toNameList = (value) => {
  if (Array.isArray(value)) return value;
  if (typeof value !== 'string') return [];
  return value.split(/[;；、，,]/).map((name) => name.trim()).filter(Boolean);
};

const getInsectName = (insect) => String(insect?.name || insect?.japaneseName || '').trim();

const getRecordPlantName = (record) => record?.name || record?.plant || record?.displayName || '';

const isGraphPlantRecord = (record, rawName = '') => Boolean(getFoodWebPlantRole(record, rawName));

const hasRecordForPlant = (records, plantName, { flowerVisit }) =>
  records.some((record) => {
    if (isFlowerVisitRecord(record) !== flowerVisit) return false;
    const raw = getRecordPlantName(record);
    if (!isGraphPlantRecord(record, raw)) return false;
    return matchesPlantName(String(raw).trim(), plantName);
  });

export const hasLarvalHostForPlant = (insect, plantName) => {
  if (!insect || !plantName) return false;
  if (Array.isArray(insect.hostPlantsDetailed) && insect.hostPlantsDetailed.length > 0) {
    return hasRecordForPlant(insect.hostPlantsDetailed, plantName, { flowerVisit: false });
  }
  return toNameList(insect.hostPlants).some((raw) => matchesPlantName(String(raw || '').trim(), plantName));
};

export const hasFlowerVisitForPlant = (insect, plantName, visitorsByPlant) => {
  if (!insect || !plantName) return false;
  const insectName = getInsectName(insect);
  if (!insectName) return false;
  if (plantNameKeys(plantName).some((key) => visitorsByPlant.get(key)?.has(insectName))) return true;
  return Array.isArray(insect.hostPlantsDetailed) && hasRecordForPlant(insect.hostPlantsDetailed, plantName, { flowerVisit: true });
};

// 昆虫名 → 訪花する植物名（正規化した名前）
export const buildVisitedPlantsByInsect = (flowerVisitPlants) => {
  const map = new Map();
  if (!flowerVisitPlants || typeof flowerVisitPlants !== 'object') return map;
  Object.entries(flowerVisitPlants).forEach(([plantName, insects]) => {
    if (!plantName || !Array.isArray(insects)) return;
    const normalizedPlant = normalizeNetworkPlantName(plantName) || String(plantName).trim();
    if (!normalizedPlant || normalizedPlant === '不明') return;
    insects.forEach((insectName) => {
      const key = String(insectName || '').trim();
      if (!key) return;
      if (!map.has(key)) map.set(key, new Set());
      map.get(key).add(normalizedPlant);
    });
  });
  return map;
};

// 植物名 → 訪花する昆虫名。訪花データに加えて、昆虫ごとの記録にある訪花も入れる
export const buildVisitorsByPlant = (flowerVisitPlants, allInsects) => {
  const map = new Map();
  const addVisit = (plantName, insectName) => {
    if (!plantName || !insectName) return;
    plantNameKeys(plantName).forEach((key) => {
      if (!map.has(key)) map.set(key, new Set());
      map.get(key).add(insectName);
    });
  };
  if (flowerVisitPlants && typeof flowerVisitPlants === 'object') {
    Object.entries(flowerVisitPlants).forEach(([plantName, insects]) => {
      if (!plantName || !Array.isArray(insects)) return;
      insects.forEach((insectName) => addVisit(plantName, insectName));
    });
  }
  if (!Array.isArray(allInsects)) return map;
  allInsects.forEach((insect) => {
    const insectName = getInsectName(insect);
    if (!insectName) return;
    const records = insect?.hostPlantsDetailed;
    if (!Array.isArray(records) || records.length === 0) return;
    records.forEach((record) => {
      if (!isFlowerVisitRecord(record)) return;
      const rawPlant = getRecordPlantName(record);
      if (!isGraphPlantRecord(record, rawPlant)) return;
      addVisit(String(rawPlant).trim(), insectName);
    });
  });
  return map;
};

// 昆虫名（name・japaneseName のどちらでも） → 種のデータ。同じ名前が複数あれば先に出たほうを使う
export const buildInsectLookup = (allInsects) => {
  const map = new Map();
  if (!Array.isArray(allInsects)) return map;
  allInsects.forEach((insect) => {
    const names = [insect?.name, insect?.japaneseName]
      .filter(Boolean)
      .map((n) => String(n).trim())
      .filter(Boolean);
    names.forEach((name) => {
      if (!map.has(name)) map.set(name, insect);
    });
  });
  return map;
};

// 植物のページに出す昆虫。昆虫名 → { detail, hasHost, hasFlowerVisit } で、Map の順が図に並べる順になる
export const buildPlantInsectMeta = ({
  currentPlantName,
  plantInsects,
  allInsects,
  hostPlantsMap,
  insectLookup,
  visitorsByPlant
}) => {
  const metaByName = new Map();
  if (!currentPlantName) return metaByName;

  const addInsect = (rawName, detail, hasHost, hasFlowerVisit) => {
    const name = String(rawName || '').trim();
    if (!name) return;
    if (!metaByName.has(name)) {
      metaByName.set(name, { detail: detail || insectLookup.get(name) || null, hasHost: false, hasFlowerVisit: false });
    }
    const meta = metaByName.get(name);
    meta.hasHost ||= hasHost;
    meta.hasFlowerVisit ||= hasFlowerVisit;
  };

  // ページから渡された昆虫、食草の一覧、訪花の一覧の順。同じ昆虫が何度も出るときは、食草・訪花の別を合わせる
  if (Array.isArray(plantInsects)) {
    plantInsects.forEach((insect) => {
      addInsect(getInsectName(insect), insect, insect?.hasHost === true, insect?.hasFlowerVisit === true);
    });
  }
  const plantKeys = plantNameKeys(currentPlantName);
  plantKeys.forEach((key) => {
    const hosts = hostPlantsMap?.[key];
    if (Array.isArray(hosts)) hosts.forEach((name) => addInsect(name, null, true, false));
  });
  plantKeys.forEach((key) => {
    visitorsByPlant.get(key)?.forEach((name) => addInsect(name, null, false, true));
  });

  // どの一覧にも無い植物名だけ、全種の記録を1件ずつ調べる
  if (metaByName.size === 0 && Array.isArray(allInsects)) {
    allInsects.forEach((insect) => {
      const hasHost = hasLarvalHostForPlant(insect, currentPlantName);
      const hasFlowerVisit = hasFlowerVisitForPlant(insect, currentPlantName, visitorsByPlant);
      if (hasHost || hasFlowerVisit) addInsect(getInsectName(insect), insect, hasHost, hasFlowerVisit);
    });
  }

  // 一覧に片方の関係しか無くても、種の記録にもう片方があれば付ける
  metaByName.forEach((meta) => {
    if (!meta.detail) return;
    meta.hasHost ||= hasLarvalHostForPlant(meta.detail, currentPlantName);
    meta.hasFlowerVisit ||= hasFlowerVisitForPlant(meta.detail, currentPlantName, visitorsByPlant);
  });

  return metaByName;
};

// 昆虫1種が使う植物。items は部位ごとに1件（選択中の種の詳細に使う）、
// plantOrder・hostSet・flowerSet は植物ごとにまとめたもの（図のノードに使う）
export const getInsectPlantItems = (insect, visitedPlantsByInsect) => {
  const hostMap = new Map();
  const flowerMap = new Map();
  const plantOrder = new Set();

  const addPlant = (rawName, kind, part = '') => {
    const raw = String(rawName || '').trim();
    if (!raw || raw === '不明') return;
    const normalized = normalizeNetworkPlantName(raw) || raw;
    if (!normalized || normalized === '不明') return;
    const map = kind === 'flower' ? flowerMap : hostMap;
    if (!map.has(normalized)) map.set(normalized, new Set());
    if (part) map.get(normalized).add(part);
    plantOrder.add(normalized);
  };

  if (Array.isArray(insect.hostPlantsDetailed) && insect.hostPlantsDetailed.length > 0) {
    for (const p of insect.hostPlantsDetailed) {
      const raw = p?.name || p?.plant || p?.displayName || p?.hostPlant || p?.hostPlantName || '';
      const role = getFoodWebPlantRole(p, raw);
      if (!role) continue;
      const part = String(p?.part || p?.organ || p?.site || p?.parasiticPart || p?.plantPart || '').trim();
      addPlant(raw, role, part);
    }
  } else {
    toNameList(insect.hostPlants).forEach((raw) => addPlant(raw, 'host'));
  }

  const insectNames = new Set([insect.name, insect.japaneseName]
    .filter(Boolean)
    .map((n) => String(n).trim())
    .filter(Boolean));
  insectNames.forEach((name) => {
    visitedPlantsByInsect.get(name)?.forEach((plantName) => addPlant(plantName, 'flower'));
  });

  const toList = (map) => [...map].flatMap(([name, parts]) =>
    parts.size === 0 ? [{ name, part: '' }] : [...parts].map((part) => ({ name, part })));

  return {
    hostItems: toList(hostMap),
    flowerItems: toList(flowerMap),
    plantOrder: [...plantOrder],
    hostSet: new Set(hostMap.keys()),
    flowerSet: new Set(flowerMap.keys())
  };
};

// 植物を使う昆虫の名前。食草の一覧、訪花の一覧の順。
// 種のデータがある昆虫は、その記録でも関係を確かめられたものだけにする
export const getPlantInsects = (plantName, { hostPlantsMap, visitorsByPlant, insectLookup }) => {
  if (!plantName) return [];
  const keys = plantNameKeys(plantName);
  const names = new Set([
    ...keys.flatMap((key) => toNameList(hostPlantsMap?.[key])),
    ...keys.flatMap((key) => [...(visitorsByPlant.get(key) || [])])
  ]);
  return [...names].filter((name) => {
    if (!name) return false;
    const insect = insectLookup.get(name);
    return !insect || hasLarvalHostForPlant(insect, plantName) || hasFlowerVisitForPlant(insect, plantName, visitorsByPlant);
  });
};
