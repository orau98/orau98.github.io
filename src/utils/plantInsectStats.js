import { isPlantHostRecord } from './hostResource.js';
import { getPlantAliases, normalizePlantKey } from './plantNameUtils.js';

const insectId = insect => String(insect?.id || insect?.name || insect?.japaneseName || '').trim();

/** 植物ごとの関連種数は昆虫IDを数え、カードに並べる和名は同名の種をまとめる。 */
export function buildPlantInsectStats(insects = [], plantDetails = {}, hostPlants = {}, flowerVisitPlants = {}) {
  if (!Array.isArray(insects) || !insects.length) return { countsByPlant: {}, namesByPlant: {} };
  const idsByName = new Map();
  const namesById = new Map();
  for (const insect of insects) {
    const id = insectId(insect);
    const name = (insect?.name || insect?.japaneseName || '').trim();
    if (!id || !name) continue;
    if (!idsByName.has(name)) idsByName.set(name, new Set());
    idsByName.get(name).add(id);
    if (!namesById.has(id)) namesById.set(id, name);
  }

  const idsByPlant = new Map();
  function addPlant(rawName, ids) {
    const raw = String(rawName || '').trim();
    if (!raw || raw === '不明' || !ids) return;
    const cleaned = raw.replace(/[(（][^)）]*[)）]/g, '').trim();
    for (const name of new Set([normalizePlantKey(raw), normalizePlantKey(cleaned)])) {
      if (!name || name === '不明') continue;
      if (!idsByPlant.has(name)) idsByPlant.set(name, new Set());
      const known = idsByPlant.get(name);
      for (const id of ids) known.add(id);
    }
  }

  for (const index of [hostPlants, flowerVisitPlants]) {
    for (const [plant, names] of Object.entries(index || {})) {
      if (!Array.isArray(names)) continue;
      for (const name of names) addPlant(plant, idsByName.get(String(name || '').trim()));
    }
  }
  for (const insect of insects) {
    const id = insectId(insect);
    if (!id) continue;
    const records = insect.hostPlantsDetailed;
    if (Array.isArray(records) && records.length) {
      for (const record of records) {
        if (isPlantHostRecord(record)) addPlant(record?.name || record?.displayName || record?.plant, [id]);
      }
    } else {
      const legacy = insect.hostPlants;
      const names = Array.isArray(legacy) ? legacy : String(legacy || '').split(/[;；、，,]/);
      for (const plant of names) addPlant(plant, [id]);
    }
  }

  const plants = new Set([
    ...Object.keys(plantDetails || {}),
    ...Object.keys(hostPlants || {}),
    ...Object.keys(flowerVisitPlants || {}),
  ]);
  const countsByPlant = {};
  const namesByPlant = {};
  for (const plant of plants) {
    const name = plant.trim();
    if (!name || name === '不明') continue;
    const ids = new Set();
    for (const alias of [name, ...getPlantAliases(plantDetails?.[name])]) {
      const key = normalizePlantKey(alias);
      for (const id of idsByPlant.get(key) || []) ids.add(id);
    }
    countsByPlant[name] = ids.size;
    const names = new Set([...ids].map(id => namesById.get(id)).filter(Boolean));
    namesByPlant[name] = [...names].sort((a, b) => a.localeCompare(b, 'ja'));
  }
  return { countsByPlant, namesByPlant };
}
