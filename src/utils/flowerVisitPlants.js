import { isPlantHostRecord } from './hostResource.js';

// Adults eating flower tissue are feeding on the host. Match affirmative
// reports so nectar visits and notes about unconfirmed damage keep their meaning.
const flowerTissueFeeding = /花(?:弁|びら)?(?:の食害を(?:確認|観察|記録)した|を(?:摂食|食害)(?:した|(?=$|[。／/]))|を食べた)/;

export const isFlowerVisitRecord = (record) => {
  if (!record) return false;
  if (typeof record.isFlowerVisit === 'boolean') return record.isFlowerVisit;
  const lifeStage = (record?.lifeStage || '').trim();
  const plantPart = (record?.plantPart || '').trim();
  const partCompact = plantPart.replace(/\s+/g, '');
  // An unspecified stage (or flower-stalk feeding) does not establish an adult visit.
  return lifeStage === '成虫'
    && partCompact.replace(/花[梗茎]/g, '').includes('花')
    && !flowerTissueFeeding.test(record.notes || '');
};

const normalizeFlowerVisitPlant = (value) => {
  if (!value || typeof value !== 'string') return '';
  return value
    .replace(/[（(][^）)]*科[^）)]*[）)]/g, '')
    .replace(/[（(][^）)]*[）)]/g, '')
    .trim();
};

// 先に届いた植物側の索引と昆虫側の記録を合わせる。どちらも共有キャッシュなので変更しない。
export function buildFlowerVisitMap(insects = [], indexedVisits = {}) {
  const visitors = new Map();
  const addVisit = (rawPlant, insectName) => {
    const plant = normalizeFlowerVisitPlant(String(rawPlant || '').trim());
    if (!plant || plant === '不明') return;
    if (!visitors.has(plant)) {
      const existing = indexedVisits?.[plant];
      visitors.set(plant, new Set(Array.isArray(existing) ? existing : []));
    }
    visitors.get(plant).add(insectName);
  };

  for (const insect of insects || []) {
    const name = (insect?.name || insect?.japaneseName || '').trim();
    if (!name) continue;
    if (Array.isArray(insect.flowerVisitPlants)) {
      for (const plant of insect.flowerVisitPlants) addVisit(plant, name);
    }
    if (Array.isArray(insect.hostPlantsDetailed)) {
      for (const record of insect.hostPlantsDetailed) {
        if (isPlantHostRecord(record) && isFlowerVisitRecord(record)) {
          addVisit(record.name || record.displayName || record.plant, name);
        }
      }
    }
  }
  const merged = { ...indexedVisits };
  for (const [plant, names] of visitors) merged[plant] = [...names];
  return merged;
}
