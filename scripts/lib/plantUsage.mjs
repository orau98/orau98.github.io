import { isPlantHostRecord, isNamedDeadLeafRecord } from '../../src/utils/hostResource.js';
import { isFlowerVisitRecord } from '../../src/utils/flowerVisitPlants.js';

const unique = (values) => [...new Set(values.filter((value) => value && value !== '不明'))];

// Detailed records are authoritative even when every record is an adult flower visit.
// "Host" follows the source dataset; it does not imply a recorded larval stage.
export function getPlantUsage(insect = {}, normalize = (value) => String(value || '').trim()) {
  const detailed = insect.hostPlantsDetailed;
  if (Array.isArray(detailed) && detailed.length > 0) {
    const records = detailed.filter(isPlantHostRecord);
    const names = (flower) => unique(records
      .filter((record) => isFlowerVisitRecord(record) === flower)
      .map((record) => normalize(record.displayName || record.name || record.plant)));
    const deadLeafPlants = unique(detailed.filter(isNamedDeadLeafRecord)
      .map((record) => normalize(record.name || record.plant_name)));
    return { hostPlants: names(false), flowerPlants: names(true), deadLeafPlants };
  }
  const legacy = Array.isArray(insect.hostPlants) ? insect.hostPlants
    : String(insect.hostPlants || '').split(/[;；、,，]/);
  return { hostPlants: unique(legacy.map(normalize)), flowerPlants: [], deadLeafPlants: unique((insect.deadLeafPlants || []).map(normalize)) };
}

export function getSubstrateLabels(insect, locale = 'ja') {
  return unique((insect.hostPlantsDetailed || []).filter((record) => !isPlantHostRecord(record)).map((record) => {
    const name = String(record.name || record.plant || '').trim();
    const part = String(record.plantPart || '').trim();
    if (!name || !part || name.includes(part)) return name;
    const label = locale === 'en' && /^(?:枯れ?葉|落ち?葉)$/.test(part) ? 'dead leaves' : part;
    return locale === 'en' ? `${name} (${label})` : `${name}（${part}）`;
  }));
}

export function getPlantInsectUsage(insect, plantName, normalize) {
  const usage = getPlantUsage(insect, normalize);
  const key = normalize(plantName);
  // A generated page key may already be normalized; some legacy family labels
  // are not idempotent under a second normalization pass. Preserve the exact key.
  const matches = (names) => names.includes(plantName) || names.includes(key);
  return { host: matches(usage.hostPlants), flower: matches(usage.flowerPlants), deadLeaf: matches(usage.deadLeafPlants) };
}

export function uniqueInsects(insects = []) {
  return [...new Map(insects.map((insect) => [insect.id || insect.japaneseName || insect.name, insect])).values()];
}
