import { getPlantRecordRole } from './flowerVisitPlants.js';
import { buildInsectNameIndex } from './insectNameIndex.js';
import { buildInsectPath } from './insectSlug.js';
import { normalizePlantKey } from './plantNameUtils.js';
import { isNamedSubstrateEvidence } from './sourceNonfeedingEvidence.js';

// 植物ページに出す昆虫と、その植物との関係（食草・訪花・枯れ葉・採集）を決める規則。
// 昆虫の利用記録（hostPlantsDetailed）にこの植物があれば、その記録だけで決める。
// なければ、植物ごとの索引（植物名 → 昆虫名）と、昆虫に付いた植物名の一覧から決める。
//
// targetNames はこの植物を指す名前（正準名と別名）、normalizedTargets はそれを normalizePlantKey でそろえた Set。

/**
 * 植物ごとの索引に、この植物の名前で載っている昆虫の和名を、関係ごとに集める。
 * 同じ和名の昆虫が複数いると、どの種の記録か決められないので使わない。
 */
export const collectPlantRelationMembers = ({
  allInsects, hostPlants, flowerVisitPlants, deadLeafPlants, collectionInsects, substrateInsects, normalizedTargets,
}) => {
  const { uniqueIdByName } = buildInsectNameIndex(allInsects);
  const collect = (map) => {
    const result = new Set();
    for (const [name, insects] of Object.entries(map || {})) {
      if (!normalizedTargets.has(normalizePlantKey(name)) || !Array.isArray(insects)) continue;
      for (const insectName of insects) {
        const name = String(insectName || '').trim();
        if (uniqueIdByName.get(name)) result.add(name);
      }
    }
    return result;
  };
  const collecting = new Set((collectionInsects || [])
    .filter((name) => uniqueIdByName.get(name)));
  const substrates = new Set((substrateInsects || [])
    .filter((name) => uniqueIdByName.get(name)));
  return { hosts: collect(hostPlants), flowers: collect(flowerVisitPlants), deadLeaves: collect(deadLeafPlants), collecting,
    ...(substrates.size > 0 ? { substrates } : {}) };
};

export const createTargetPlantMatcher = (targetNames, normalizedTargets) => (plant) => {
  if (typeof plant !== 'string' || !plant) return false;
  if (targetNames.includes(plant)) return true;
  const normalizedPlant = normalizePlantKey(plant);
  if (normalizedTargets.has(normalizedPlant)) return true;
  const cleanPlant = plant.replace(/[(（][^)）]*[)）]/g, '').trim();
  if (targetNames.includes(cleanPlant)) return true;
  const normalizedClean = normalizePlantKey(cleanPlant);
  if (normalizedTargets.has(normalizedClean)) return true;
  return false;
};

/** この植物と関係のある昆虫だけを、関係の種類（has…）と採集記録の出典・種類を付けて返す */
export const classifyPlantInsects = (allInsects, { targetNames, normalizedTargets, relationMembers, locale }) => {
  const matchesTargetPlant = createTargetPlantMatcher(targetNames, normalizedTargets);
  return allInsects.flatMap((insect) => {
    const name = (insect.name || insect.japaneseName || '').trim();
    const records = Array.isArray(insect.hostPlantsDetailed) ? insect.hostPlantsDetailed : [];
    const matching = records.filter((row) => row && matchesTargetPlant(row.name || row.displayName || row.plant || row.plant_name));
    // The catalog provides only the compact non-feeding evidence needed for
    // the reverse plant profile. The host/flower/dead-leaf indexes still
    // determine the other roles; a collection record alone must not erase
    // an independently recorded feeding relationship.
    const compactCollection = insect._detail === false && Array.isArray(insect.collectionRecords)
      ? insect.collectionRecords.filter(row => row && matchesTargetPlant(row.name) && getPlantRecordRole(row) === 'collection')
      : [];
    const compactSubstrate = insect._detail === false && Array.isArray(insect.substrateRecords)
      ? insect.substrateRecords.filter(row => row && matchesTargetPlant(row.name) && isNamedSubstrateEvidence(row))
      : [];
    const substrateRecords = matching.length > 0
      ? matching.filter(isNamedSubstrateEvidence)
      : compactSubstrate;
    // Require an exact guarded record before making a public substrate claim.
    // Index membership alone can locate a candidate but is not source evidence.
    const hasNamedSubstrate = substrateRecords.length > 0;
    const indexedNamedSubstrate = relationMembers.substrates?.has(name) === true;
    let hasHost;
    let hasFlowerVisit;
    let hasDeadLeaves;
    let hasCollection;
    if (matching.length > 0) {
      const roles = new Set(matching.map(getPlantRecordRole));
      hasHost = roles.has('host');
      hasFlowerVisit = roles.has('flower');
      hasDeadLeaves = roles.has('deadLeaf');
      hasCollection = roles.has('collection');
    } else {
      const hosts = Array.isArray(insect.hostPlants) ? insect.hostPlants : String(insect.hostPlants || '').split(/[、,；;]/);
      hasCollection = compactCollection.length > 0 || relationMembers.collecting.has(name);
      // 新しい逆引きにある食草との共存は維持し、旧方式の配列のみから採集を復活させない。
      hasHost = relationMembers.hosts.has(name) || (!hasCollection && !hasNamedSubstrate && !indexedNamedSubstrate && hosts.some(matchesTargetPlant));
      hasFlowerVisit = relationMembers.flowers.has(name) || (Array.isArray(insect.flowerVisitPlants) && insect.flowerVisitPlants.some(matchesTargetPlant));
      hasDeadLeaves = relationMembers.deadLeaves.has(name) || (Array.isArray(insect.deadLeafPlants) && insect.deadLeafPlants.some(matchesTargetPlant));
    }
    if (!hasHost && !hasFlowerVisit && !hasDeadLeaves && !hasCollection && !hasNamedSubstrate) return [];
    const collectionRecords = matching.length > 0
      ? matching.filter((row) => getPlantRecordRole(row) === 'collection')
      : compactCollection;
    const collectionReferences = [...new Set(collectionRecords
      .flatMap((row) => String(row.reference || '').split(/[;；]/).map((source) => source.trim()).filter(Boolean)))];
    const collectionObservationTypes = [...new Set(collectionRecords.map(row => row.observationType).filter(Boolean))];
    return [{ ...insect, path: buildInsectPath(insect, locale), hasHost, hasFlowerVisit, hasDeadLeaves, hasCollection, collectionReferences, collectionObservationTypes,
      ...(hasNamedSubstrate ? { hasNamedSubstrate: true, substrateRecords } : {}) }];
  });
};

/** 食草と訪花の両方に載る昆虫の種数 */
export const countInsectsInBoth = (hostInsects, flowerInsects) => {
  const collectKeys = (insects) => new Set(insects
    .map((insect) => String(insect?.id || insect?.name || insect?.japaneseName || '').trim())
    .filter(Boolean));
  const flowerKeys = collectKeys(flowerInsects);
  return [...collectKeys(hostInsects)].filter((key) => flowerKeys.has(key)).length;
};
