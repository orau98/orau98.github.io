import { getPlantRecordRole, hasFlowerVisitWithoutAdultStage } from '../../src/utils/flowerVisitPlants.js';
import { getPlantInsectUsage } from './plantUsage.mjs';
import { buildInsectNameIndex } from '../../src/utils/insectNameIndex.js';
import { isEnglishLocale } from '../../src/utils/locale.js';
import { getCollectionPlantList, getCollectionPresentation, getCollectionRecordLabel } from '../../src/utils/plantCollectionPresentation.js';
import { isUnambiguousPlantAlias } from '../../src/utils/plantNameUtils.js';
import { getPublicHostPlantEvidenceNotes } from '../../src/utils/publicHostPlantNotes.js';

function escape(value = '') {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

function evidenceMarkup(records, locale) {
  const isEnglish = isEnglishLocale(locale);
  const present = (value) => value && !['不明', '未記載', '記載なし'].includes(value);
  const distinct = (values) => [...new Set(values.filter(present))];
  const stages = distinct(records.map(({lifeStage}) => lifeStage))
    .map((value) => (isEnglish ? ({成虫:'Adult',幼虫:'Larva',蛹:'Pupa',卵:'Egg'})[value] || value : value));
  const parts = distinct(records.map(({plantPart}) => plantPart))
    .map((value) => (isEnglish ? ({葉:'Leaf',花:'Flower',茎:'Stem',根:'Root',果実:'Fruit'})[value] || value : value));
  const sources = distinct(records.flatMap(({reference}) =>
    String(reference || '').split(/[;；]/).map((value) => value.trim())));
  const notes = getPublicHostPlantEvidenceNotes(records);
  const association = distinct(records.filter(record => record.observationType !== '採集植物').map(record => getCollectionRecordLabel(record, locale)));
  return [
    association.length && `<p>${isEnglish ? 'Observation: ' : '記録内容：'}${association.map(escape).join(isEnglish ? ', ' : '、')}</p>`,
    stages.length && `<p>${isEnglish ? 'Life stage: ' : '生活段階：'}${stages.map(escape).join(isEnglish ? ', ' : '、')}</p>`,
    parts.length && `<p>${isEnglish ? 'Plant parts noted: ' : '記録された部位：'}${parts.map(escape).join(isEnglish ? ', ' : '、')}</p>`,
    sources.length && `<p class="collection-source">${isEnglish ? 'Source: ' : '出典：'}${sources.map((item) => `<cite>${escape(item)}</cite>`).join(isEnglish ? '; ' : '、')}</p>`,
    notes.length && `<p>${notes.map(escape).join(isEnglish ? ' / ' : '。')}</p>`,
  ].filter(Boolean).join('');
}

export function collectionMetaLinksForInsect(insect, plantDetails, locale, resolveHref) {
  const records = (insect.hostPlantsDetailed || []).filter((record) => getPlantRecordRole(record) === 'collection');
  if (!records.length) return [];
  return getCollectionPlantList(records, plantDetails, locale).map((entry) => ({
    ...entry, href: resolveHref(entry), name: entry.name,
  }));
}

export function collectionMetaRecordsForPlant(insect, plantName, detail = {}, normalize = (value) => value) {
  const names = new Set(
    [plantName, detail.name, ...(Array.isArray(detail.aliases) ? detail.aliases : [])]
      .filter(Boolean).map(normalize).filter(Boolean),
  );
  return (insect.hostPlantsDetailed || []).filter((record) =>
    getPlantRecordRole(record) === 'collection'
    && names.has(normalize(record.name || record.plant_name || '')),
  );
}

export function collectionMetaPlantKeys(plantName, detail, normalize, reviewedNames = []) {
  const canonical = normalize(plantName);
  // 現行の和名別名ページは残す。出典を保持した正規名ページのときだけ、
  // その植物に属する別名キーも読む（同形異義語は対象外）。
  const aliases = detail?.collectionInsects?.length && Array.isArray(detail.aliases) ? detail.aliases : [];
  return [...new Set([
    canonical, ...aliases.filter(isUnambiguousPlantAlias).map(normalize), ...reviewedNames.map(normalize),
  ].filter(Boolean))];
}

// Both the plant profile and its directory use the same relationship rule.
// A collection/oviposition-only association is related but not plant use.
// A separate host/flower/dead-leaf record on the same plant is retained.
export function getStaticPlantRelation(insect, plantName, detail = {}, normalize = value => value, reviewedNames = []) {
  const canonical = normalize(plantName);
  const aliases = new Set(collectionMetaPlantKeys(plantName, detail, normalize, reviewedNames));
  const normalizeUsageName = (name) => {
    const key = normalize(name);
    return aliases.has(key) ? canonical : key;
  };
  const usage = getPlantInsectUsage(insect, plantName, normalizeUsageName);
  const records = collectionMetaRecordsForPlant(insect, plantName, detail, normalize);
  const flowerRecords = (insect.hostPlantsDetailed || []).filter(record => {
    const name = normalizeUsageName(record.displayName || record.name || record.plant || record.plant_name || '');
    return name === canonical || name === plantName;
  });
  const unknownFlowerStage = usage.flower && hasFlowerVisitWithoutAdultStage(flowerRecords);
  return { usage, records, isUse: !records.length || usage.host || usage.flower || usage.deadLeaf,
    ...(unknownFlowerStage ? { unknownFlowerStage: true } : {}) };
}

export function collectionPlantDetailsOnly(plantDetails = {}) {
  return Object.fromEntries(Object.entries(plantDetails)
    .filter(([, detail]) => detail?.collectionInsects?.length)
    .map(([name, detail]) => [name, {
      collectionInsects: detail.collectionInsects,
      ...(detail.collectionObservationTypes?.length ? { collectionObservationTypes: detail.collectionObservationTypes } : {}),
    }]));
}

export function makeStaticCollectionInsectIndex(insects = []) {
  const { uniqueIdByName } = buildInsectNameIndex(insects);
  const insectsById = new Map(insects.map((insect) => [insect.id, insect]));
  return (detail) => (detail?.collectionInsects || [])
    .map((name) => insectsById.get(uniqueIdByName.get(name))).filter(Boolean);
}

export function renderCollectionMetaSection(items, locale, pageKind) {
  if (!items.length) return '';
  const copy = getCollectionPresentation(locale, items.flatMap(item => item.records));
  const heading = pageKind === 'plant' ? copy.plantHeading : copy.insectHeading;
  return `<section class="collection-evidence" data-plant-relation="collection" aria-labelledby="collection-evidence-heading">
    <h3 id="collection-evidence-heading">${escape(heading)}</h3>
    <p>${escape(copy.qualifier)}</p>
    <ul>${items.map(({name, href, sourceName, records}) => `<li>
      ${href ? `<a href="${escape(href)}">${escape(name)}</a>` : escape(name)}
      ${sourceName && sourceName !== name ? `<span class="meta-note">（${escape(sourceName)}）</span>` : ''}
      ${evidenceMarkup(records, locale)}
    </li>`).join('')}</ul>
  </section>`;
}
