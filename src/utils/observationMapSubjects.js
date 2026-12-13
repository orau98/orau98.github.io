import { splitInsectScientificName } from './insectScientificName.js';
import { isFlowerVisitRecord } from './flowerVisitPlants.js';
import { isNonPlantResourceName, isPlantHostRecord } from './hostResource.js';
import { isUnambiguousPlantAlias, normalizePlantKey, resolveHostPlantHomonym } from './plantNameUtils.js';
import { observationAliasCandidate, observationAliasScientificName } from './observationPlantAliases.js';

const rankWords = { subsp: 'subspecies', ssp: 'subspecies', var: 'variety', f: 'form' };
const plantRanks = { 科: 'family', 属: 'genus', 目: 'order' };
const plantRankNames = new WeakMap();

export function canSearchJapaneseName(label) {
  return /^[ァ-ヶー・]+$/u.test(label) && isUnambiguousPlantAlias(label);
}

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

// iNaturalist treats 属/科/目 as separate search terms. Search the stem,
// then use the full catalogue name to verify the returned taxon.
export function taxonSearchTerm({ name, rank, vernacular }) {
  return vernacular && plantRanks[name.slice(-1)] === rank ? name.slice(0, -1) : name;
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

export function hostMapOptions(insect, fallback, plantDetails) {
  const detailed = [insect.hostPlantsDetailed, insect.hostPlantDetails, fallback].find(rows => rows?.length);
  const plain = Array.isArray(insect.hostPlants) ? insect.hostPlants : String(insect.hostPlants || '').split(/[;；、,]/);
  const records = detailed || plain.map(name => ({ name }));
  const plants = new Map();
  for (const record of records) {
    if (!isPlantHostRecord(record) || isFlowerVisitRecord(record)) continue;
    const label = resolveHostPlantHomonym(normalizePlantKey(record.name), record.family);
    if (!label || label === '不明' || isNonPlantResourceName(label)) continue;
    plants.set(label, plantMapSubject(label, plantDetails, '', record.family));
  }
  return [...plants.values()];
}
