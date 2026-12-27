import { isCollectionPlantRecord, isNamedDeadLeafRecord, isPlantHostRecord } from './hostResource.js';

// Adults eating flower tissue are feeding on the host. Match affirmative
// reports so nectar visits and notes about unconfirmed damage keep their meaning.
const flowerTissueFeeding = /花(?:弁|びら)?(?:の食害を(?:確認|観察|記録)した|を(?:摂食|食害)(?:した|(?=$|[。／/]))|を食べた)/;

// Explicitly observed damage to flowers (including damage listed beside leaves)
// is flower-tissue feeding; require an affirmative observation, not a negation.
const flowerDamageObserved = /花(?:弁|びら)?への(?:激しい)?食害を(?:確認|観察|記録)(?:した(?=$|[。／/\s])|(?=\s*(?:$|[。／/])))/;

// A documented host association at the flower itself is not a nectar visit.
// Keep this affirmative source phrase narrow; uncertain or negated claims do not match.
const flowerHostParasitism = /寄主の花部に寄生(?:した)?(?=$|[。／/])/;

export const isFlowerVisitRecord = (record) => {
  // 明示した採集区分を、花や以前のキャッシュのヒントで上書きしない。
  if (!record || isCollectionPlantRecord(record)) return false;
  // An explicit source category establishes a visit even when the life stage
  // was not reported. Never infer an adult or override affirmative feeding.
  const observationType = String(record.observationType || record.observation_type || '').normalize('NFKC').trim();
  if (observationType === '訪花') {
    return isPlantHostRecord(record)
      && !flowerTissueFeeding.test(record.notes || '')
      && !flowerDamageObserved.test(record.notes || '')
      && !flowerHostParasitism.test(record.notes || '');
  }
  if (typeof record.isFlowerVisit === 'boolean') return record.isFlowerVisit;
  const lifeStage = (record.lifeStage || record.life_stage || '').trim();
  const plantPart = (record.plantPart || record.plant_part || '').trim();
  const partCompact = plantPart.replace(/\s+/g, '');
  // An unspecified stage (or flower-stalk feeding) does not establish an adult visit.
  return lifeStage === '成虫'
    && partCompact.replace(/花[梗茎]/g, '').includes('花')
    && !flowerTissueFeeding.test(record.notes || '')
    && !flowerDamageObserved.test(record.notes || '')
    && !flowerHostParasitism.test(record.notes || '');
};

// 植物という対象と、その植物との関係（証拠）を別に判定する。
export const getPlantRecordRole = (record) => {
  if (!record) return 'other';
  if (isCollectionPlantRecord(record)) return 'collection';
  if (isNamedDeadLeafRecord(record)) return 'deadLeaf';
  if (!isPlantHostRecord(record)) return 'other';
  return isFlowerVisitRecord(record) ? 'flower' : 'host';
};

// An explicitly recorded visit is not evidence of adulthood when its stage is absent.
export const hasFlowerVisitWithoutAdultStage = (records = []) => (Array.isArray(records) ? records : []).some(record =>
  getPlantRecordRole(record) === 'flower' && String(record.lifeStage || record.life_stage || '').trim() !== '成虫');

export const normalizeFlowerVisitPlant = (value) => {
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
    (record) => getPlantRecordRole(record) === 'flower', () => true);

export const buildDeadLeafMap = (insects = []) =>
  buildPlantRelationMap(insects, 'deadLeafPlants',
    (record) => getPlantRecordRole(record) === 'deadLeaf', (name) => isNamedDeadLeafRecord({ name, plantPart: '枯れ葉' }));
