import { getPlantRecordRole } from './flowerVisitPlants.js';
import { getNonFeedingPlantType } from './hostResource.js';
import { buildInsectPath } from './insectSlug.js';
import { isEnglishLocale } from './locale.js';
import { buildPlantCanonicalMaps } from './plantListMerge.js';
import { normalizePlantKey } from './plantNameUtils.js';
import { buildPlantPath } from './siteTaxonomy.js';

export function getCollectionRecordLabel(record, locale = 'ja') {
  const type = getNonFeedingPlantType(record);
  const labels = {
    採集植物: ['採集', 'Collection'],
    産卵植物: ['産卵', 'Oviposition'],
    摂食未確認: ['摂食未確認', 'Feeding unconfirmed'],
  };
  return labels[type]?.[isEnglishLocale(locale) ? 1 : 0] || '';
}

export function getCollectionPresentation(locale = 'ja', records = []) {
  if (records.some(record => getNonFeedingPlantType(record) === '摂食未確認')) {
    return isEnglishLocale(locale) ? {
      insectHeading: 'Plant associations without confirmed feeding',
      plantHeading: 'Insects associated with this plant without confirmed feeding',
      qualifier: 'These records do not establish feeding by the named species.',
      summaryLabel: 'Other records',
    } : {
      insectHeading: '摂食未確認の植物との関係',
      plantHeading: 'この植物で摂食未確認の記録がある昆虫',
      qualifier: 'これらは当該種の摂食を確認した記録ではありません。',
      summaryLabel: '摂食未確認',
    };
  }
  const extended = records.some((record) => {
    const type = getNonFeedingPlantType(record);
    return type && type !== '採集植物';
  });
  if (extended) return isEnglishLocale(locale) ? {
    insectHeading: 'Plant associations without confirmed feeding',
    plantHeading: 'Insects associated with this plant without confirmed feeding',
    qualifier: 'These collection or oviposition records do not establish feeding.',
    summaryLabel: 'Other records',
  } : {
    insectHeading: '摂食未確認の植物との関係',
    plantHeading: 'この植物で摂食以外の記録がある昆虫',
    qualifier: '採集・産卵の記録であり、摂食を示すものではありません。',
    summaryLabel: '摂食未確認',
  };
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
