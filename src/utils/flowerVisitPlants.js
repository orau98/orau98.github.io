import { isNamedDeadLeafRecord, isPlantHostRecord } from './hostResource.js';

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

const buildPlantRelationMap = (insects, catalogField, usesPlant, acceptsName) => {
  const map = {};
  for (const insect of insects || []) {
    const insectName = (insect?.name || insect?.japaneseName || '').trim();
    if (!insectName) continue;
    const addPlant = (name) => {
      const plantName = normalizeFlowerVisitPlant(String(name || '').trim());
      if (!plantName || plantName === '不明' || !acceptsName(plantName)) return;
      const names = map[plantName] ||= [];
      if (!names.includes(insectName)) names.push(insectName);
    };
    if (Array.isArray(insect[catalogField])) insect[catalogField].forEach(addPlant);
    if (Array.isArray(insect.hostPlantsDetailed)) {
      for (const record of insect.hostPlantsDetailed) {
        if (record && usesPlant(record)) addPlant(record.name || record.displayName || record.plant || record.plant_name);
      }
    }
  }
  return map;
};

export const buildFlowerVisitMap = (insects = []) =>
  buildPlantRelationMap(insects, 'flowerVisitPlants',
    (record) => isPlantHostRecord(record) && isFlowerVisitRecord(record), () => true);

export const buildDeadLeafMap = (insects = []) =>
  buildPlantRelationMap(insects, 'deadLeafPlants', isNamedDeadLeafRecord, (name) => isNamedDeadLeafRecord({ name, plantPart: '枯れ葉' }));
