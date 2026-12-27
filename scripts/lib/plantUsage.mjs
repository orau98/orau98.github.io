import { isPlantHostRecord, isCollectionPlantRecord } from '../../src/utils/hostResource.js';
import { isNamedSubstrateEvidence } from '../../src/utils/sourceNonfeedingEvidence.js';
import { getPlantRecordRole } from '../../src/utils/flowerVisitPlants.js';

const unique = (values) => [...new Set(values.filter((value) => value && value !== '不明'))];

// Detailed records are authoritative even when every record is an adult flower visit.
// "Host" follows the source dataset; it does not imply a recorded larval stage.
export function getPlantUsage(insect = {}, normalize = (value) => String(value || '').trim()) {
  const detailed = insect.hostPlantsDetailed;
  if (Array.isArray(detailed) && detailed.length > 0) {
    const names = (role, display = true) => unique(detailed
      .filter((record) => getPlantRecordRole(record) === role)
      .map((record) => normalize((display && record.displayName) || record.name || record.plant || record.plant_name)));
    const collectionPlants = names('collection', false);
    const namedSubstratePlants = unique(detailed.filter(isNamedSubstrateEvidence)
      .map(record => normalize(record.name || record.plant || record.plant_name)));
    return {
      hostPlants: names('host'), flowerPlants: names('flower'), deadLeafPlants: names('deadLeaf', false),
      ...(collectionPlants.length ? { collectionPlants } : {}),
      ...(namedSubstratePlants.length ? { namedSubstratePlants } : {}),
    };
  }
  const legacy = Array.isArray(insect.hostPlants) ? insect.hostPlants
    : String(insect.hostPlants || '').split(/[;；、,，]/);
  return { hostPlants: unique(legacy.map(normalize)), flowerPlants: [], deadLeafPlants: unique((insect.deadLeafPlants || []).map(normalize)) };
}

export function getSubstrateLabels(insect, locale = 'ja') {
  return unique((insect.hostPlantsDetailed || []).filter((record) =>
    !isCollectionPlantRecord(record) && !isPlantHostRecord(record)).map((record) => {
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
  return {
    host: matches(usage.hostPlants), flower: matches(usage.flowerPlants), deadLeaf: matches(usage.deadLeafPlants),
    ...(usage.collectionPlants?.length ? { collection: matches(usage.collectionPlants) } : {}),
    ...(usage.namedSubstratePlants?.length ? { namedSubstrate: matches(usage.namedSubstratePlants) } : {}),
  };
}

export function uniqueInsects(insects = []) {
  return [...new Map(insects.map((insect) => [insect.id || insect.japaneseName || insect.name, insect])).values()];
}
