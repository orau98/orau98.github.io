import { splitInsectScientificName } from './insectScientificName.js';
import { getPlantRecordRole } from './flowerVisitPlants.js';
import { isNonPlantResourceName } from './hostResource.js';
import { isUnambiguousPlantAlias, normalizePlantKey, resolveHostPlantHomonym } from './plantNameUtils.js';
import { observationAliasCandidate, observationAliasScientificName } from './observationPlantAliases.js';

const API = 'https://api.inaturalist.org/v1';
const JAPAN = '6737';
export const mapColors = { insect: '#c04a08', plant: '#006f79' };
// Zoomed out, one point marker stands for a cell of 5 km or more and hides the plant grid.
// From this zoom on iNaturalist places a marker for every 1 km or so.
export const insectPointsZoom = 8;
// Grid tiles are split into 32 x 32 cells at every zoom. Width in Japan, at about 36 degrees north.
export const gridCellKm = zoom => 32400 / 2 ** (zoom + 5);
const ancestors = { insect: 47158, plant: 47126 };
const rankWords = { subsp: 'subspecies', ssp: 'subspecies', var: 'variety', f: 'form' };
const plantObservationRanks = ['species', 'subspecies', 'variety', 'form', 'hybrid'];
const plantInfraRanks = ['subspecies', 'variety', 'form'];
// iNaturalist moved the former Q. crispula (359971) to this variety (1609986).
// Keep the map on the narrow Mizunara concept, including when only its old binomial is supplied.
const acceptedPlantNames = new Map([
  ['species:Quercus crispula', 'Quercus mongolica crispula'],
  ['variety:Quercus crispula crispula', 'Quercus mongolica crispula'],
  ['variety:Quercus mongolica grosseserrata', 'Quercus mongolica crispula'],
]);
// Consult these only after looking for the catalogue's own scientific name.
// The Kew WCVP synonym of var. candicans is B. nivea (IPNI 2678360-4).
// iNaturalist retains var. nipononivea separately within that broader species.
const reviewedPlantMatches = new Map([
  ['variety:Boehmeria nivea candicans', { id: 159288, name: 'Boehmeria nivea', rank: 'species', speciesWide: true }],
  ['variety:Boehmeria nivea nivea', { id: 159288, name: 'Boehmeria nivea', rank: 'species', speciesWide: true }],
  ['form:Boehmeria nivea concolor nipononivea', { id: 448045, name: 'Boehmeria nivea nipononivea', rank: 'variety' }],
  // Japanese walnut was raised to species rank. J. mandshurica is a different iNaturalist taxon.
  ['variety:Juglans mandshurica sachalinensis', { id: 122793, name: 'Juglans ailantifolia', rank: 'species' }],
]);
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

export function plantMapSubject(label, details, scientificName = '', family = '') {
  const entry = details?.[label];
  const rank = plantRanks[label.slice(-1)];
  // The Japanese Red List and iNaturalist both distinguish タイワントリアシ
  // (B. formosana, taxon 764815) from B. sieboldiana under its own name.
  let name = label === 'タイワントリアシ' ? 'Boehmeria formosana'
    : entry?.scientificName || scientificName || observationAliasScientificName(label, details, family);
  if (rank === 'family' || rank === 'order') {
    name = (details && catalogueRankNames(details).get(label)) || name;
  } else if (rank === 'genus') {
    name = entry?.genus || name;
  }
  const aliasCandidate = !name && !rank && observationAliasCandidate(label, details, family);
  return { key: label, kind: 'plant', label, scientificName: name, ...(aliasCandidate && { aliasCandidate }) };
}

export function taxonQuery({ kind, scientificName, label = '', aliasCandidate }) {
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
  if (!raw && kind === 'plant' && canSearchJapaneseName(label)) {
    return { name: label, rank: 'species', vernacular: true, ...(aliasCandidate && { aliasCandidate }) };
  }
  if (kind === 'insect') {
    const { parts, remainder } = splitInsectScientificName(raw);
    if (!parts.length || remainder) return null;
    const [genus, , species, subspecies] = parts;
    return { name: [genus, species, subspecies].filter(Boolean).join(' '), rank: subspecies ? 'subspecies' : 'species' };
  }
  // Prefer the specific infraspecific epithet and rank recorded in the host list.
  // YList includes author citations both before and after infraspecific ranks.
  // Exclude qualifiers and cultivated groups before removing author tokens.
  if (/\b(?:cv|group|sensu|auct|non|cf|aff)\b|['"‘’]/i.test(raw)) return null;
  const botanical = raw.split(' ').filter((word, index) => index < 2 ||
    !/^(?:\(?[A-Z][\p{L}.()-]*|et|ex|&|\d{4})$/u.test(word)).join(' ');
  const match = /^([A-Z][a-z-]+) (?:([×x]) ?)?([a-z][a-z-]+)((?: (?:subsp|ssp|var|f)\.? [a-z][a-z-]+)*)$/.exec(botanical);
  if (!match || ['sp', 'cf', 'aff', 'spp'].includes(match[3])) return null;
  const [, genus, hybrid, species, suffix] = match;
  const levels = [...suffix.matchAll(/ (subsp|ssp|var|f)\.? ([a-z][a-z-]+)/g)];
  const botanicalRank = levels.length ? rankWords[levels.at(-1)[1]] : hybrid ? 'hybrid' : 'species';
  // Intermediate nominotypical epithets add no search term. Keep a distinct
  // intermediate name so that it cannot accidentally trigger a species fallback.
  const epithets = levels.filter((level, i) => i === levels.length - 1 || level[2] !== species).map(level => level[2]);
  return { name: [genus, hybrid && '×', species, ...epithets].filter(Boolean).join(' '), rank: botanicalRank };
}

const comparableName = (name) => String(name || '').toLowerCase()
  .replace(/\b(?:ssp|subsp|var|f)\.?\s+/g, '').replace(/\s+[x×]\s*/g, ' × ').replace(/\s+/g, ' ').trim();

function exactMatches(results, query, kind) {
  const expected = comparableName(query.name);
  const nameMatches = taxon => query.vernacular
    ? taxon.preferred_common_name === query.name || (query.rank !== 'species' && taxon.matched_term === query.name)
    : comparableName(taxon.name) === expected || comparableName(taxon.matched_term) === expected;
  return results.filter(taxon => taxon.is_active && Number.isInteger(taxon.id)
    && taxon.ancestor_ids?.includes(ancestors[kind])
    && (taxon.rank === query.rank || (query.rank === 'hybrid' && taxon.rank === 'species')
      || (kind === 'plant' && query.vernacular && query.rank === 'species' && plantObservationRanks.includes(taxon.rank)))
    && nameMatches(taxon));
}

export function matchTaxon(results, query, kind) {
  const matches = exactMatches(results, query, kind);
  return matches.length === 1 ? matches[0] : null;
}

export function hostMapOptions(insect, fallback, plantDetails) {
  const detailed = [insect.hostPlantsDetailed, insect.hostPlantDetails, fallback].find(rows => rows?.length);
  const plain = Array.isArray(insect.hostPlants) ? insect.hostPlants : String(insect.hostPlants || '').split(/[;；、,]/);
  const records = detailed || plain.map(name => ({ name }));
  const plants = new Map();
  for (const record of records) {
    if (getPlantRecordRole(record) !== 'host') continue;
    const label = resolveHostPlantHomonym(normalizePlantKey(record.name), record.family);
    if (!label || label === '不明' || isNonPlantResourceName(label)) continue;
    plants.set(label, plantMapSubject(label, plantDetails, '', record.family));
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

function canSearchJapaneseName(label) {
  return /^[ァ-ヶー・]+$/u.test(label) && isUnambiguousPlantAlias(label);
}

async function searchTaxa(term, ranks, kind, signal, japanese = false) {
  const params = new URLSearchParams({ q: term, taxon_id: ancestors[kind], is_active: 'true', rank: ranks, per_page: japanese ? '100' : '30' });
  if (japanese) params.set('locale', 'ja');
  const data = await json(API + '/taxa?' + params, signal);
  return data.total_results === data.results.length ? data.results : null;
}

export async function resolveTaxon(query, kind, signal, label = '') {
  const accepted = kind === 'plant' && acceptedPlantNames.get(query.rank + ':' + query.name);
  if (accepted) query = { name: accepted, rank: 'variety' };
  // iNaturalist tokenizes 属/科/目 separately and can return thousands of
  // unrelated taxa for that character. Match the complete name after search.
  const term = query.vernacular && plantRanks[query.name.slice(-1)] === query.rank ? query.name.slice(0, -1) : query.name;
  const ranks = kind === 'plant' && query.vernacular && query.rank === 'species'
    ? plantObservationRanks.join(',') : kind === 'plant' && plantInfraRanks.includes(query.rank)
      ? plantInfraRanks.join(',') : query.rank === 'hybrid' ? 'hybrid,species' : query.rank;
  const results = await searchTaxa(term, ranks, kind, signal, query.vernacular);
  const exact = exactMatches(results || [], query, kind);
  if (results && kind === 'plant' && query.vernacular && query.aliasCandidate) {
    // An alternative common name alone can refer to several plants. Require
    // agreement between the catalogue alias and the complete iNaturalist match.
    const local = taxonQuery({ kind, scientificName: query.aliasCandidate });
    const named = results.filter(t => t.is_active && Number.isInteger(t.id) && t.ancestor_ids?.includes(ancestors.plant)
      && plantObservationRanks.includes(t.rank) && [t.matched_term, t.preferred_common_name].includes(query.name));
    if (named.length !== 1) return null;
    const [taxon] = named;
    if (taxon.preferred_common_name === query.name) return taxon;
    return local && taxon.rank === local.rank && comparableName(taxon.name) === comparableName(local.name) ? taxon : null;
  }
  if (exact.length) return exact.length === 1 ? exact[0] : null;
  if (kind === 'plant' && plantInfraRanks.includes(query.rank) && results) {
    // Across infraspecific ranks, require the complete active scientific name.
    // The same last epithet in a different species is insufficient.
    const reranked = results.filter(t => plantInfraRanks.includes(t.rank) && comparableName(t.name) === comparableName(query.name)
      && t.is_active && Number.isInteger(t.id) && t.ancestor_ids?.includes(ancestors.plant));
    if (reranked.length) return reranked.length === 1 ? reranked[0] : null;
    const reviewed = reviewedPlantMatches.get(query.rank + ':' + query.name);
    if (reviewed) {
      const response = await json(API + '/taxa/' + reviewed.id + '?locale=ja', signal);
      const taxon = response.results.find(t => t.id === reviewed.id && t.is_active && t.rank === reviewed.rank
        && comparableName(t.name) === comparableName(reviewed.name) && t.ancestor_ids?.includes(ancestors.plant));
      if (taxon) return reviewed.speciesWide ? { ...taxon, speciesWide: true } : taxon;
    }
  }
  if (kind !== 'plant' || query.vernacular || !canSearchJapaneseName(label)
    || !plantObservationRanks.includes(query.rank)) return null;

  const alternatives = await searchTaxa(label, plantObservationRanks.join(','), kind, signal, true);
  if (!alternatives) return null;
  const japanese = alternatives.filter(t => t.is_active && Number.isInteger(t.id) && t.ancestor_ids?.includes(ancestors.plant)
    && t.preferred_common_name === label);
  if (query.rank === 'species' || query.rank === 'hybrid') return matchTaxon(japanese, query, kind);
  const parts = query.name.split(' ');
  const binomial = parts.slice(0, 2).join(' ');
  const terminalName = binomial + ' ' + parts.at(-1);
  // The same named taxon can be catalogued as a subspecies or a variety.
  // Require the Japanese name AND the scientific name, including the final epithet.
  const lower = japanese.filter(t => (t.rank === query.rank || (query.rank !== 'form' && ['variety', 'subspecies'].includes(t.rank)))
    && [t.name, t.matched_term].some(n => comparableName(n) === comparableName(terminalName)));
  if (lower.length) return lower.length === 1 ? lower[0] : null;
  if (!results || parts.length !== 3 || parts[1] !== parts[2] || accepted) return null;
  if (japanese.some(t => t.rank !== 'species' && comparableName(t.name).startsWith(comparableName(binomial) + ' '))) return null;
  const parent = japanese.filter(t => t.rank === 'species' && comparableName(t.name) === comparableName(binomial));
  return parent.length === 1 ? { ...parent[0], speciesWide: true } : null;
}

function observationParams(taxonId) {
  return new URLSearchParams({ taxon_id: taxonId, place_id: JAPAN, mappable: 'true' });
}

export async function observationSummary(taxonId, signal) {
  const params = observationParams(taxonId);
  params.set('per_page', '0');
  params.set('return_bounds', 'true');
  const { total_results: count, total_bounds: bounds } = await json(API + '/observations?' + params, signal);
  const { swlat, swlng, nelat, nelng } = bounds || {};
  const valid = count > 0 && [swlat, swlng, nelat, nelng].every(Number.isFinite)
    && swlat >= -90 && swlat <= nelat && nelat <= 90 && swlng >= -180 && swlng <= nelng && nelng <= 180;
  return { count, extent: valid ? [[swlat, swlng], [nelat, nelng]] : null };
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
