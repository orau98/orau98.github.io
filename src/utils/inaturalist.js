import { splitInsectScientificName } from './insectScientificName.js';
import { isFlowerVisitRecord } from './flowerVisitPlants.js';
import { isNonPlantResourceName, isPlantHostRecord } from './hostResource.js';
import { isUnambiguousPlantAlias, normalizePlantKey, resolveHostPlantHomonym } from './plantNameUtils.js';

const API = 'https://api.inaturalist.org/v1';
const JAPAN = '6737';
export const mapColors = { insect: '#c04a08', plant: '#006f79' };
const ancestors = { insect: 47158, plant: 47126 };
const rankWords = { subsp: 'subspecies', ssp: 'subspecies', var: 'variety', f: 'form' };
const plantRanks = { 科: 'family', 属: 'genus', 目: 'order' };
const plantRankNames = new WeakMap();

// Family and order records often have no Latin name of their own. Their
// member species carry the Japanese/Latin pairing in the same catalogue.
function catalogueRankNames(details) {
  if (plantRankNames.has(details)) return plantRankNames.get(details);
  const names = new Map();
  const add = (label, latin) => {
    if (!label || !/^[a-z]+$/i.test(latin || '')) return;
    const name = latin[0].toUpperCase() + latin.slice(1).toLowerCase();
    names.set(label, names.has(label) && names.get(label) !== name ? '' : name);
  };
  for (const row of Object.values(details)) {
    add(row?.familyName || row?.family, row?.familyLatin);
    add(row?.order, row?.orderLatin);
  }
  plantRankNames.set(details, names);
  return names;
}

export function plantMapSubject(label, details, scientificName = '') {
  const entry = details?.[label];
  const rank = plantRanks[label.slice(-1)];
  let name = scientificName || entry?.scientificName || '';
  if (rank === 'family' || rank === 'order') {
    name = (details && catalogueRankNames(details).get(label)) || name;
  } else if (rank === 'genus') {
    name = entry?.genus || name;
  }
  return { key: label, kind: 'plant', label, scientificName: name };
}

export function taxonQuery({ kind, scientificName, label = '' }) {
  const raw = String(scientificName || '').trim().replace(/\s+/g, ' ');
  if (kind === 'plant' && /(?:類|亜[科属目]|の一種|不明)$/.test(label)) return null;
  const rank = kind === 'plant' && plantRanks[label.slice(-1)];
  if (rank) {
    const stem = label.slice(0, -1);
    const latin = /^[A-Z][a-z-]+$/.test(stem) ? stem : raw;
    if (/^[A-Z][a-z-]+$/.test(latin)) return { name: latin, rank };
    if (/^[ァ-ヶー・]+$/u.test(stem)) return { name: label, rank, vernacular: true };
    return null;
  }
  if (!raw && kind === 'plant' && /^[ァ-ヶー・]+$/u.test(label) && isUnambiguousPlantAlias(label)) {
    return { name: label, rank: 'species', vernacular: true };
  }
  if (kind === 'insect') {
    const { parts, remainder } = splitInsectScientificName(raw);
    if (!parts.length || remainder) return null;
    const [genus, , species, subspecies] = parts;
    return { name: [genus, species, subspecies].filter(Boolean).join(' '), rank: subspecies ? 'subspecies' : 'species' };
  }
  // Keep the infraspecific epithet and its rank. A parent species can cover a
  // different set of observations from the variety recorded in the host list.
  // YList includes author citations both before and after infraspecific ranks.
  // Exclude qualifiers and cultivated groups before removing author tokens.
  if (/\b(?:cv|group|sensu|auct|non|cf|aff)\b|['"‘’]/i.test(raw)) return null;
  const botanical = raw.split(' ').filter((word, index) => index < 2 ||
    !/^(?:\(?[A-Z][\p{L}.()-]*|et|ex|&|\d{4})$/u.test(word)).join(' ');
  const match = /^([A-Z][a-z-]+) (?:([×x]) ?)?([a-z][a-z-]+)(?: (subsp|ssp|var|f)\.? ([a-z][a-z-]+))?$/.exec(botanical);
  if (!match || ['sp', 'cf', 'aff', 'spp'].includes(match[3])) return null;
  const [, genus, hybrid, species, rankWord, epithet] = match;
  return { name: [genus, hybrid && '×', species, epithet].filter(Boolean).join(' '), rank: rankWords[rankWord] || (hybrid ? 'hybrid' : 'species') };
}

const comparableName = (name) => String(name || '').toLowerCase()
  .replace(/\b(?:ssp|subsp|var|f)\.?\s+/g, '').replace(/\s+[x×]\s*/g, ' × ').replace(/\s+/g, ' ').trim();

export function matchTaxon(results, query, kind) {
  const expected = comparableName(query.name);
  const nameMatches = taxon => query.vernacular
    ? taxon.preferred_common_name === query.name || (query.rank !== 'species' && taxon.matched_term === query.name)
    : comparableName(taxon.name) === expected || comparableName(taxon.matched_term) === expected;
  const matches = results.filter(taxon => taxon.is_active && Number.isInteger(taxon.id)
    && taxon.ancestor_ids?.includes(ancestors[kind])
    && (taxon.rank === query.rank || (query.rank === 'hybrid' && taxon.rank === 'species'))
    && nameMatches(taxon));
  return matches.length === 1 ? matches[0] : null;
}

export function hostMapOptions(insect, fallback, plantDetails) {
  const detailed = [insect.hostPlantsDetailed, insect.hostPlantDetails, fallback].find(rows => rows?.length);
  const plain = Array.isArray(insect.hostPlants) ? insect.hostPlants : String(insect.hostPlants || '').split(/[;；、,]/);
  const records = detailed || plain.map(name => ({ name }));
  const plants = new Map();
  for (const record of records) {
    if (!isPlantHostRecord(record) || isFlowerVisitRecord(record)) continue;
    const label = resolveHostPlantHomonym(normalizePlantKey(record.name), record.family);
    if (!label || label === '不明' || isNonPlantResourceName(label)) continue;
    plants.set(label, plantMapSubject(label, plantDetails));
  }
  return [...plants.values()];
}

const cache = new Map();
async function json(url, signal) {
  const cached = cache.get(url);
  if (cached && Date.now() - cached.time < 600000) return cached.data;
  const response = await fetch(url, { signal, credentials: 'omit' });
  if (!response.ok) throw new Error('iNaturalist HTTP ' + response.status);
  const data = await response.json();
  if (!Array.isArray(data.results) || !Number.isInteger(data.total_results)) throw new Error('Invalid iNaturalist response');
  if (cache.size >= 256) cache.delete(cache.keys().next().value);
  cache.set(url, { time: Date.now(), data });
  return data;
}

export async function resolveTaxon(query, kind, signal) {
  // iNaturalist tokenizes 属/科/目 separately and can return thousands of
  // unrelated taxa for that character. Match the complete name after search.
  const term = query.vernacular && plantRanks[query.name.slice(-1)] === query.rank ? query.name.slice(0, -1) : query.name;
  const params = new URLSearchParams({ q: term, taxon_id: ancestors[kind], is_active: 'true', rank: query.rank === 'hybrid' ? 'hybrid,species' : query.rank, per_page: '30' });
  if (query.vernacular) params.set('locale', 'ja');
  const data = await json(API + '/taxa?' + params, signal);
  if (data.total_results > data.results.length) return null;
  return matchTaxon(data.results, query, kind);
}

function observationParams(taxonId) {
  return new URLSearchParams({ taxon_id: taxonId, place_id: JAPAN, mappable: 'true' });
}

export async function observationCount(taxonId, signal) {
  const params = observationParams(taxonId);
  params.set('per_page', '0');
  return (await json(API + '/observations?' + params, signal)).total_results;
}

export function tileUrl(taxonId, kind, style) {
  const params = observationParams(taxonId);
  params.set('color', mapColors[kind]);
  return API + '/' + style + '/{z}/{x}/{y}.png?' + params;
}

export function observationsLink(taxonId, bounds) {
  const params = observationParams(taxonId);
  params.set('verifiable', 'any');
  params.set('view', 'map');
  if (bounds) {
    for (const [key, value] of Object.entries(bounds)) params.set(key, value.toFixed(5));
  }
  return 'https://www.inaturalist.org/observations?' + params;
}
