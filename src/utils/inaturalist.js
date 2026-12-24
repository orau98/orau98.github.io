import { canSearchJapaneseName, taxonQuery, taxonSearchTerm } from './observationMapSubjects.js';

export { hostMapOptions, plantMapSubject, taxonQuery } from './observationMapSubjects.js';

const API = 'https://api.inaturalist.org/v1';
const JAPAN = '6737';
export const mapColors = { insect: '#c04a08', plant: '#006f79' };
// Zoomed out, one point marker stands for a cell of 5 km or more and hides the plant grid.
// From this zoom on iNaturalist places a marker for every 1 km or so.
export const insectPointsZoom = 8;
// Grid tiles are split into 32 x 32 cells at every zoom. Width in Japan, at about 36 degrees north.
export const gridCellKm = zoom => 32400 / 2 ** (zoom + 5);
const ancestors = { insect: 47158, plant: 47126 };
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

const comparableName = (name) => String(name || '').toLowerCase()
  .replace(/\b(?:ssp|subsp|var|f)\.?\s+/g, '').replace(/\s+[x×]\s*/g, ' × ').replace(/\s+/g, ' ').trim();

function isActiveTaxon(taxon, kind) {
  return taxon.is_active && Number.isInteger(taxon.id) && taxon.ancestor_ids?.includes(ancestors[kind]);
}

function uniqueMatch(matches) {
  return matches.length === 1 ? matches[0] : null;
}

function exactMatches(candidates, query, kind) {
  const expected = comparableName(query.name);
  const nameMatches = taxon => query.vernacular
    ? taxon.preferred_common_name === query.name || (query.rank !== 'species' && taxon.matched_term === query.name)
    : comparableName(taxon.name) === expected || comparableName(taxon.matched_term) === expected;
  const rankMatches = taxon => taxon.rank === query.rank
    || (query.rank === 'hybrid' && taxon.rank === 'species')
    || (kind === 'plant' && query.vernacular && query.rank === 'species' && plantObservationRanks.includes(taxon.rank));
  return candidates.filter(taxon => rankMatches(taxon) && nameMatches(taxon));
}

export function matchTaxon(results, query, kind) {
  const candidates = results.filter(taxon => isActiveTaxon(taxon, kind));
  return uniqueMatch(exactMatches(candidates, query, kind));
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

async function searchTaxa(term, ranks, kind, signal, japanese = false) {
  const params = new URLSearchParams({ q: term, taxon_id: ancestors[kind], is_active: 'true', rank: ranks, per_page: japanese ? '100' : '30' });
  if (japanese) params.set('locale', 'ja');
  const data = await json(API + '/taxa?' + params, signal);
  // An incomplete page cannot establish uniqueness. A complete, empty search
  // can still justify checking a reviewed name or a broader species record.
  if (data.total_results !== data.results.length) return null;
  return data.results.filter(taxon => isActiveTaxon(taxon, kind));
}

function searchRanks(query, kind) {
  if (kind === 'plant' && query.vernacular && query.rank === 'species') return plantObservationRanks.join(',');
  if (kind === 'plant' && plantInfraRanks.includes(query.rank)) return plantInfraRanks.join(',');
  return query.rank === 'hybrid' ? 'hybrid,species' : query.rank;
}

function matchPlantAlias(candidates, query) {
  // Count both preferred and alternative names before accepting either one.
  const named = candidates.filter(taxon => plantObservationRanks.includes(taxon.rank)
    && (taxon.matched_term === query.name || taxon.preferred_common_name === query.name));
  const taxon = uniqueMatch(named);
  if (!taxon || taxon.preferred_common_name === query.name) return taxon;

  const local = taxonQuery({ kind: 'plant', scientificName: query.aliasCandidate });
  return local && taxon.rank === local.rank && comparableName(taxon.name) === comparableName(local.name) ? taxon : null;
}

async function fetchReviewedPlant(reviewed, signal) {
  const response = await json(API + '/taxa/' + reviewed.id + '?locale=ja', signal);
  const taxon = response.results.find(candidate => candidate.id === reviewed.id && isActiveTaxon(candidate, 'plant')
    && candidate.rank === reviewed.rank && comparableName(candidate.name) === comparableName(reviewed.name));
  if (!taxon) return null;
  return reviewed.speciesWide ? { ...taxon, speciesWide: true } : taxon;
}

function matchJapanesePlant(candidates, label, query, allowSpeciesWide) {
  const japanese = candidates.filter(taxon => taxon.preferred_common_name === label);
  if (query.rank === 'species' || query.rank === 'hybrid') {
    return uniqueMatch(exactMatches(japanese, query, 'plant'));
  }

  const parts = query.name.split(' ');
  const binomial = parts.slice(0, 2).join(' ');
  const terminalName = comparableName(binomial + ' ' + parts.at(-1));
  // A Japanese name can confirm a change between subspecies and variety if the
  // scientific name also agrees. Forms must keep their rank in this lookup.
  const lower = japanese.filter(taxon => (taxon.rank === query.rank
    || (query.rank !== 'form' && ['variety', 'subspecies'].includes(taxon.rank)))
    && [taxon.name, taxon.matched_term].some(name => comparableName(name) === terminalName));
  if (lower.length) return uniqueMatch(lower);

  if (!allowSpeciesWide || parts.length !== 3 || parts[1] !== parts[2]) return null;
  const parentName = comparableName(binomial);
  if (japanese.some(taxon => taxon.rank !== 'species' && comparableName(taxon.name).startsWith(parentName + ' '))) return null;
  const parent = uniqueMatch(japanese.filter(taxon => taxon.rank === 'species' && comparableName(taxon.name) === parentName));
  return parent ? { ...parent, speciesWide: true } : null;
}

export async function resolveTaxon(query, kind, signal, label = '') {
  const accepted = kind === 'plant' && acceptedPlantNames.get(query.rank + ':' + query.name);
  if (accepted) query = { name: accepted, rank: 'variety' };
  const candidates = await searchTaxa(taxonSearchTerm(query), searchRanks(query, kind), kind, signal, query.vernacular);

  if (candidates !== null) {
    if (kind === 'plant' && query.vernacular && query.aliasCandidate) return matchPlantAlias(candidates, query);

    const exact = exactMatches(candidates, query, kind);
    if (exact.length) return uniqueMatch(exact);

    if (kind === 'plant' && plantInfraRanks.includes(query.rank)) {
      // Across ranks, the complete scientific name must still match.
      const expected = comparableName(query.name);
      const reranked = candidates.filter(taxon => plantInfraRanks.includes(taxon.rank) && comparableName(taxon.name) === expected);
      if (reranked.length) return uniqueMatch(reranked);

      const reviewed = reviewedPlantMatches.get(query.rank + ':' + query.name);
      if (reviewed) {
        const taxon = await fetchReviewedPlant(reviewed, signal);
        if (taxon) return taxon;
      }
    }
  }

  if (kind !== 'plant' || query.vernacular || !canSearchJapaneseName(label)
    || !plantObservationRanks.includes(query.rank)) return null;
  const japanese = await searchTaxa(label, plantObservationRanks.join(','), kind, signal, true);
  if (japanese === null) return null;
  return matchJapanesePlant(japanese, label, query, candidates !== null && !accepted);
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
