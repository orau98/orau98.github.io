import { getPlantRecordRole } from './flowerVisitPlants.js';
import { buildInsectPath } from './insectSlug.js';
import { isEnglishLocale } from './locale.js';
import { buildPlantCanonicalMaps } from './plantListMerge.js';
import { normalizePlantKey } from './plantNameUtils.js';
import { buildPlantPath } from './siteTaxonomy.js';

export function getCollectionPresentation(locale = 'ja') {
  return isEnglishLocale(locale) ? {
    insectHeading: 'Plants on which insects were collected',
    plantHeading: 'Insects collected on this plant',
    qualifier: 'These collection records do not establish feeding.',
  } : {
    insectHeading: '採集植物',
    plantHeading: 'この植物で採集された昆虫',
    qualifier: '採集の記録であり、摂食を示すものではありません。',
  };
}

export function getCollectionPlantList(records = [], plantDetails = {}, locale = 'ja') {
  const { aliasToCanonical, normalizedToCanonical } = buildPlantCanonicalMaps(plantDetails);
  const result = new Map();
  for (const record of records) {
    if (getPlantRecordRole(record) !== 'collection') continue;
    const sourceName = String(record.name || record.plant_name || '').trim();
    const normalized = normalizePlantKey(sourceName);
    if (!normalized || normalized === '不明') continue;
    const canonical = aliasToCanonical.get(sourceName) || aliasToCanonical.get(normalized)
      || normalizedToCanonical.get(normalized) || normalized;
    if (!result.has(canonical)) {
      result.set(canonical, { name: sourceName, canonical, href: buildPlantPath(canonical, locale), records: [] });
    }
    result.get(canonical).records.push(record);
  }
  return [...result.values()];
}

export function getCollectionInsectList(plantDetail, insects = [], locale = 'ja') {
  const names = new Set(plantDetail?.collectionInsects || []);
  const match = new Map();
  for (const insect of insects) {
    const name = String(insect?.name || insect?.japaneseName || '').trim();
    if (!names.has(name)) continue;
    if (!match.has(name)) match.set(name, insect);
    else if (match.get(name)?.id !== insect.id) match.set(name, null);
  }
  return [...names].map((name) => {
    const insect = match.get(name);
    return { name, href: insect ? buildInsectPath(insect, locale) : null };
  });
}
