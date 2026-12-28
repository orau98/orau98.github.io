import fs from 'node:fs';
import path from 'node:path';
import { decodeSlug } from '../../src/utils/insectSlug.js';
import { isUnambiguousPlantAlias, normalizePlantKey } from '../../src/utils/plantNameUtils.js';
import { buildPlantCanonicalMaps } from '../../src/utils/plantListMerge.js';
import { restorePlantParentheses } from '../../src/utils/plantRouteName.js';
import { INSECT_SECTION_CONFIGS, createEmptyInsectCollections } from '../../src/utils/siteTaxonomy.js';
import { sortInsectsTaxonomically, sortPlantNamesTaxonomically } from '../../src/utils/taxonomicOrder.js';
import { SUPPLEMENTAL_INSECT_IMAGE_EXTS } from '../../src/utils/insectImageMappings.js';
import { getPlantUsage } from './plantUsage.mjs';

const routeKey = (name) => String(name ?? '').trim().normalize('NFC');

function indexUnique(map, name, record) {
  const key = routeKey(name);
  if (!key) return;
  if (!map.has(key)) map.set(key, record);
  else if (map.get(key) !== record) map.set(key, null);
}

function addToIndex(map, key, record) {
  if (!key) return;
  if (!map.has(key)) map.set(key, new Set());
  map.get(key).add(record);
}

function indexNeighbors(items) {
  return new Map(items.map((item, index) => [item, [items[index - 1], items[index + 1]].filter(Boolean)]));
}

function selectKeys(source, keys) {
  return Object.fromEntries([...keys].filter(key => Object.hasOwn(source, key)).map(key => [key, source[key]]));
}

/**
 * Load the site's generated partitions once. Route lookups are synchronous
 * and return references to shared records, so generating the English and
 * Japanese files never reloads the full collections or re-sorts the catalogue.
 */
export function createProfileRenderData(publicDir) {
  const dataDir = path.join(publicDir, 'assets', 'data-lite');
  const readPartition = name => JSON.parse(fs.readFileSync(path.join(dataDir, name + '.json'), 'utf8'));
  const plantDetails = readPartition('plant-details'); // Includes the full plant profile.
  const hostPlants = readPartition('hostplants');
  const flowerVisitPlants = readPartition('flower-visit-plants');
  const deadLeafPlants = readPartition('dead-leaf-plants');
  const ylist = readPartition('ylist-lite');
  const maps = buildPlantCanonicalMaps(plantDetails);
  const imageIndex = readPartition('image-index');
  imageIndex.names = [...new Set([...imageIndex.names, ...Object.keys(SUPPLEMENTAL_INSECT_IMAGE_EXTS)])];
  Object.assign(imageIndex.exts, SUPPLEMENTAL_INSECT_IMAGE_EXTS);
  const plantImageFilenames = fs.readFileSync(path.join(publicDir, 'plant_image_filenames.txt'), 'utf8')
    .split(/\r?\n/).map(line => line.split('→').at(-1).trim()).filter(Boolean);

  const sections = new Map();
  const allInsects = [];
  const insectsByName = new Map();
  const insectsByPlant = new Map();
  const plantsByInsect = new Map();
  const collectionPlantsByInsect = new Map();
  const namedSubstratePlantsByInsect = new Map();
  const collectionByType = new Map();
  for (const section of INSECT_SECTION_CONFIGS) {
    const canonical = new Map();
    const aliases = new Map();
    sections.set(section.routeSegment, { canonical, aliases });
    collectionByType.set(section.type, section.collectionKey);
    for (const row of readPartition(section.collectionKey)) {
      allInsects.push(row);
      indexUnique(canonical, row.id, row);
      indexUnique(canonical, row.routeName || row.name, row);
      indexUnique(aliases, row.name, row);
      for (const alias of (row.alternativeNames || '').split(/[、,，]/)) indexUnique(aliases, alias, row);
      addToIndex(insectsByName, row.name, row);
      const { hostPlants: hosts, flowerPlants: flowers, deadLeafPlants: deadLeaves, collectionPlants = [], namedSubstratePlants = [] } = getPlantUsage(row, normalizePlantKey);
      if (collectionPlants.length) collectionPlantsByInsect.set(row, collectionPlants);
      if (namedSubstratePlants.length) namedSubstratePlantsByInsect.set(row, namedSubstratePlants);
      const names = new Set([...hosts, ...flowers, ...deadLeaves]);
      plantsByInsect.set(row, names);
      for (const name of names) addToIndex(insectsByPlant, name, row);
    }
  }

  const catalogOrder = new Map(allInsects.map((row, index) => [row, index]));
  const insectNeighbors = indexNeighbors(sortInsectsTaxonomically(allInsects));
  const plantNeighbors = indexNeighbors(sortPlantNamesTaxonomically(Object.keys(hostPlants), plantDetails));
  const legacyTargets = new Map();
  // Old public name routes can stand for one of several present-day IDs.
  // The generated Japanese entry identifies it even when English meta URLs
  // use a translated slug. Read the old HTML only on an inventory miss.
  const legacyTarget = (type, name) => {
    const key = type + '/' + name;
    if (legacyTargets.has(key)) return legacyTargets.get(key);
    const file = path.join(publicDir, type, name, 'index.html');
    let target = '';
    if (fs.existsSync(file)) {
      const html = fs.readFileSync(file, 'utf8');
      const href = html.match(/<link\s+rel=["']canonical["']\s+href=["']([^"']+)/i)?.[1];
      if (href) {
        const url = new URL(href, 'https://orau98.github.io');
        const segments = url.pathname.split('/').filter(Boolean);
        if (url.origin === 'https://orau98.github.io' && segments.at(-2) === type) {
          const value = decodeSlug(segments.at(-1));
          target = segments.includes('meta') ? value.replace(/\.html$/, '') : value;
        }
      }
    }
    legacyTargets.set(key, target);
    return target;
  };
  const grouped = (records) => {
    const result = createEmptyInsectCollections();
    for (const row of records) result[collectionByType.get(row.type)].push(row);
    return result;
  };
  const addNamedInsects = (set, names) => {
    for (const name of names ?? []) {
      for (const row of insectsByName.get(name) ?? []) set.add(row);
    }
  };

  const findPlant = name => {
    if (Object.hasOwn(plantDetails, name)) return name;
    if (isUnambiguousPlantAlias(name) && maps.aliasToCanonical.has(name)) return maps.aliasToCanonical.get(name);
    if (/[()]/.test(name)) {
      const full = restorePlantParentheses(name);
      if (Object.hasOwn(plantDetails, full)) return full;
      if (isUnambiguousPlantAlias(full) && maps.aliasToCanonical.has(full)) return maps.aliasToCanonical.get(full);
    }
    const normalized = normalizePlantKey(name);
    return maps.normalizedToCanonical.get(normalized) || normalized;
  };

  function insectProps(subject) {
    const rows = new Set([subject, ...insectNeighbors.get(subject)]);
    const keys = new Set(plantsByInsect.get(subject));
    for (const name of [...keys]) {
      keys.add(findPlant(name));
      // Match the detail component's secondary lookup for e.g. フジの花蕾.
      const part = name.match(/^([^の]+)の/);
      if (part) keys.add(part[1]);
    }
    for (const name of keys) addNamedInsects(rows, hostPlants[name]);
    // Collection needs name/alias labels, but must not add feeding neighbors or records.
    const detailKeys = new Set(keys);
    for (const name of [...(collectionPlantsByInsect.get(subject) ?? []), ...(namedSubstratePlantsByInsect.get(subject) ?? [])]) {
      detailKeys.add(name);
      detailKeys.add(findPlant(name));
    }
    return { ...grouped(rows), plantDetails: selectKeys(plantDetails, detailKeys),
      hostPlants: selectKeys(hostPlants, keys), flowerVisitPlants: selectKeys(flowerVisitPlants, keys), deadLeafPlants: selectKeys(deadLeafPlants, keys) };
  }

  function plantProps(name, subject) {
    const names = new Set([name, subject.name, ...(subject.aliases || [])]);
    for (const key of [...names]) names.add(normalizePlantKey(key));
    const rows = new Set();
    // Include collecting records in the initial profile without adding them to feeding records.
    addNamedInsects(rows, subject.collectionInsects);
    addNamedInsects(rows, subject.substrateInsects);
    for (const key of names) {
      addNamedInsects(rows, hostPlants[key]);
      addNamedInsects(rows, flowerVisitPlants[key]);
      addNamedInsects(rows, deadLeafPlants[key]);
      for (const row of insectsByPlant.get(key) ?? []) rows.add(row);
    }
    // Neighbor records are used only by the footer navigation. Never fold
    // their insects into this plant's host or flower-visitor lists.
    const navNames = new Set([...names, ...(plantNeighbors.get(name) || [])]);
    // The page lists the first few insects of each group. Keep the catalogue order the app
    // uses, so that the static list is the one that stays on screen.
    const inCatalogOrder = [...rows].sort((a, b) => catalogOrder.get(a) - catalogOrder.get(b));
    return { ...grouped(inCatalogOrder), plantDetails: selectKeys(plantDetails, navNames),
      hostPlants: selectKeys(hostPlants, navNames), flowerVisitPlants: selectKeys(flowerVisitPlants, names), deadLeafPlants: selectKeys(deadLeafPlants, names) };
  }

  function getProfileData(pathname) {
    const match = /^(?:\/(en))?\/([^/]+)\/([^/?#]+)\/?$/.exec(pathname);
    if (!match) return null;
    const [, language, type, slug] = match;
    const locale = language || 'ja';
    const name = decodeSlug(slug);
    if (!name || name === '.' || name === '..' || /[/\\\0]/.test(name)) return null;
    let subject, props;
    if (type === 'plant') {
      const canonical = findPlant(name);
      subject = Object.hasOwn(plantDetails, canonical) ? plantDetails[canonical] : null;
      if (!subject) {
        const known = insectsByPlant.has(canonical) || [hostPlants, flowerVisitPlants, deadLeafPlants, ylist.familiesMap, ylist.ordersMap]
          .some(index => Object.hasOwn(index, canonical));
        const target = known ? canonical : legacyTarget(type, name);
        if (!target) return null;
        subject = Object.hasOwn(plantDetails, target) ? plantDetails[target] : { name: target };
      }
      props = plantProps(name, subject);
    } else {
      const section = sections.get(type);
      if (!section) return null;
      const key = routeKey(name);
      subject = section.canonical.has(key) ? section.canonical.get(key) : section.aliases.get(key);
      if (!subject) subject = section.canonical.get(routeKey(legacyTarget(type, name)));
      if (!subject) return null;
      props = insectProps(subject);
    }
    return { pathname, kind: type === 'plant' ? 'plant' : 'insect', type, locale, subject,
      props: { ...props, theme: 'light', locale, insectPartitionsReady: true }, imageIndex, plantImageFilenames };
  }

  return { getProfileData };
}
