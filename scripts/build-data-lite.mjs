import fs from 'fs';
import path from 'path';
import { createHash } from 'crypto';
import Papa from 'papaparse';
import { attachPlantIdentificationKeys } from './lib/plantIdentificationKeys.mjs';
import {
  attachPlantDiagnosticAccounts,
  reviewedPlantIdentities,
  retainedPlantAccounts,
  reviewedPlantProfiles,
} from './lib/plantDiagnosticAccounts.mjs';
import { fileURLToPath, pathToFileURL } from 'url';
import { INSECT_COLLECTION_KEYS } from '../src/utils/siteTaxonomy.js';
import { countInsectLinkedPlants, mergePlantEntries } from '../src/utils/plantListMerge.js';
import { getPlantProfileBucketFile } from '../src/utils/speciesRecordKey.js';
import { writeHomePreviewIfPossible } from './lib/homePreview.mjs';
import {
  buildFlowerVisitPlantDataset,
  buildHostPlantDataset,
  cleanString,
  isNonPlantResourceName,
  isSuspiciousPlantName,
} from './lib/dataLiteBuilders.mjs';
import {
  assignInsectRouteNames,
  buildSpeciesBuckets,
  partitionHostplantRows,
  processInsects,
  splitPlantProfiles,
  toCatalogRecord,
  toDetailRecord,
} from './lib/dataLiteRecords.mjs';
import { augmentYListLiteWithScientificAliases, buildYListLite } from './lib/ylistLite.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ROOT = path.join(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const OUT_DIR = process.env.DATA_LITE_OUT_DIR
  ? path.resolve(process.env.DATA_LITE_OUT_DIR)
  : path.join(PUBLIC_DIR, 'assets', 'data-lite');

function readText(filePath) {
  if (!fs.existsSync(filePath)) return '';
  return fs.readFileSync(filePath, 'utf-8');
}

function readFirstExistingText(paths) {
  for (const filePath of paths) {
    const text = readText(filePath);
    if (text) return text;
  }
  return '';
}

function parseCsv(text, opts = {}) {
  const normalizedText = (text || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const result = Papa.parse(normalizedText, { header: true, skipEmptyLines: true, transformHeader: (h)=>h.trim(), ...opts });
  return result.data || [];
}

function mergeRowsById(primaryRows = [], secondaryRows = [], idKey = 'insect_id') {
  if (!Array.isArray(primaryRows) || primaryRows.length === 0) {
    return Array.isArray(secondaryRows) ? [...secondaryRows] : [];
  }
  const merged = [...primaryRows];
  const seen = new Set(
    primaryRows
      .map((row) => cleanString(row?.[idKey]))
      .filter(Boolean),
  );
  (secondaryRows || []).forEach((row) => {
    const id = cleanString(row?.[idKey]);
    if (!id || seen.has(id)) return;
    merged.push(row);
    seen.add(id);
  });
  return merged;
}

async function build() {
  console.log('[data-lite] start');
  const normalizedInsectsCsv = readText(path.join(ROOT, 'normalized_data', 'insects.csv'));
  const publicInsectsCsv = readText(path.join(PUBLIC_DIR, 'insects.csv'));
  const hostplantsCsv = readFirstExistingText([
    path.join(ROOT, 'normalized_data', 'hostplants.csv'),
    path.join(PUBLIC_DIR, 'hostplants.csv'),
  ]);
  const notesCsv = readFirstExistingText([
    path.join(ROOT, 'normalized_data', 'general_notes.csv'),
    path.join(PUBLIC_DIR, 'general_notes.csv'),
  ]);
  const ylistLitePath = path.join(OUT_DIR, 'ylist-lite.json');

  if ((!normalizedInsectsCsv && !publicInsectsCsv) || !hostplantsCsv) {
    console.warn('[data-lite] required normalized CSVs not found; skipping');
    return;
  }

  const insects = mergeRowsById(
    parseCsv(normalizedInsectsCsv || publicInsectsCsv),
    normalizedInsectsCsv && publicInsectsCsv ? parseCsv(publicInsectsCsv) : [],
  );
  const { insectRows, plantIndexRows, skipped } = partitionHostplantRows(parseCsv(hostplantsCsv));
  if (skipped.suspicious > 0) {
    console.warn(`[data-lite] filtered suspicious hostplant rows from plant index: ${skipped.suspicious}`);
  }
  if (skipped.nonPlantResource > 0) {
    console.warn(`[data-lite] filtered non-plant resource rows from plant index: ${skipped.nonPlantResource}`);
  }
  if (skipped.invalidPlantName > 0) {
    console.warn(`[data-lite] filtered invalid plant-index names (meta parity): ${skipped.invalidPlantName}`);
  }
  const notes = parseCsv(notesCsv);
  const ylistCsv = readText(path.join(PUBLIC_DIR, '20210514YList_download.csv'));
  const ylistRows = ylistCsv ? parseCsv(ylistCsv) : [];
  const plantProfilesCsv = readFirstExistingText([
    path.join(ROOT, 'normalized_data', 'plant_profiles.csv'),
    path.join(PUBLIC_DIR, 'plant_profiles.csv'),
  ]);
  const plantProfiles = reviewedPlantProfiles(attachPlantIdentificationKeys(parseCsv(plantProfilesCsv)));
  const floraCsv = readText(path.join(ROOT, 'data/source_audits/ndl-flora-occurrences-2026-12-05.csv'));
  const floraOccurrences = floraCsv ? parseCsv(floraCsv) : [];

  // Import converter from app util (ESM)
  const { convertNormalizedDataToStandardFormat } = await import(pathToFileURL(path.join(ROOT, 'src', 'utils', 'normalizedDataParser.js')).href);
  const normalized = convertNormalizedDataToStandardFormat(insects, insectRows, notes);

  assignInsectRouteNames(normalized);

  const slimmedCollections = Object.fromEntries(
    INSECT_COLLECTION_KEYS.map((key) => [key, (normalized[key] || []).map(toDetailRecord)]),
  );
  const catalogCollections = Object.fromEntries(
    INSECT_COLLECTION_KEYS.map((key) => [key, (normalized[key] || []).map(toCatalogRecord)]),
  );

  // Ensure output dir
  fs.mkdirSync(OUT_DIR, { recursive: true });
  // Write split files for lazy loading
  const write = (name, data) => {
    const p = path.join(OUT_DIR, name);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify(data), 'utf-8');
    const size = fs.statSync(p).size;
    console.log('[data-lite] wrote', p, `size=${size} bytes`);
  };

  INSECT_COLLECTION_KEYS.forEach((key) => {
    write(`${key}.json`, slimmedCollections[key]);
    write(path.join('catalog', `${key}.json`), catalogCollections[key]);
  });

  const writeQuiet = (name, data) => {
    const p = path.join(OUT_DIR, name);
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.writeFileSync(p, JSON.stringify(data), 'utf-8');
  };
  fs.rmSync(path.join(OUT_DIR, 'species'), { recursive: true, force: true });
  const speciesBuckets = {};
  INSECT_COLLECTION_KEYS.forEach((key) => {
    const records = slimmedCollections[key];
    const buckets = buildSpeciesBuckets(records);
    speciesBuckets[key] = buckets.length;
    buckets.forEach((bucket, index) => writeQuiet(path.join('species', key, `${index}.json`), bucket));
    console.log('[data-lite] wrote species buckets', key, `buckets=${buckets.length} records=${records.length}`);
  });

  // Build and write full dataset for runtime consumption
  // ylist-lite source resolution, in priority order:
  //   1. public/20210514YList_download.csv  (original YList CSV, currently not in the repo)
  //   2. normalized_data/ylist-lite.json    (canonical committed snapshot)
  //   3. public/assets/data-lite/ylist-lite.json (legacy fallback)
  // The frontend resolves plant aliases/families from this file, so a missing or
  // empty result must fail the build instead of silently degrading the site.
  const readJsonIfValid = (filePath, label) => {
    const text = readText(filePath);
    if (!text) return null;
    try {
      return JSON.parse(text);
    } catch (error) {
      console.warn(`[data-lite] failed to parse ${label}:`, error?.message || error);
      return null;
    }
  };
  const ylistSnapshotPath = path.join(ROOT, 'normalized_data', 'ylist-lite.json');
  const hostPlantTargets = new Set(
    plantIndexRows
      .map(r => cleanString(r.plant_name))
      .filter(name => name && name !== '不明' && !isSuspiciousPlantName(name) && !isNonPlantResourceName(name))
  );
  let builtYListLite = null;
  if (ylistRows.length > 0) {
    builtYListLite = buildYListLite(ylistRows, hostPlantTargets);
    console.log('[data-lite] ylist-lite built from public/20210514YList_download.csv');
  } else {
    builtYListLite = readJsonIfValid(ylistSnapshotPath, 'normalized_data/ylist-lite.json');
    if (builtYListLite) {
      console.log('[data-lite] ylist-lite loaded from normalized_data/ylist-lite.json snapshot');
    } else {
      builtYListLite = readJsonIfValid(ylistLitePath, 'existing ylist-lite.json');
      if (builtYListLite) {
        console.warn(
          '[data-lite] ylist-lite reused from previous public output; ' +
          'restore normalized_data/ylist-lite.json so the source of truth is tracked.',
        );
      }
    }
  }
  const ylistLite = augmentYListLiteWithScientificAliases(
    reviewedPlantIdentities(builtYListLite || { plants: {}, familiesMap: {}, ordersMap: {}, aliasToCanonical: {} }, plantProfiles),
  );
  if (
    Object.keys(ylistLite.plants || {}).length === 0 &&
    Object.keys(ylistLite.aliasToCanonical || {}).length === 0
  ) {
    throw new Error(
      '[data-lite] ylist-lite.json would be empty: no YList CSV, no normalized_data/ylist-lite.json ' +
      'snapshot, and no previous output found. Aborting so plant alias/family resolution does not break.',
    );
  }
  const processedCollections = Object.fromEntries(
    INSECT_COLLECTION_KEYS.map((key) => [key, processInsects(normalized[key])]),
  );
  const allProcessedInsects = INSECT_COLLECTION_KEYS.flatMap(
    (key) => processedCollections[key],
  );
  const { hostPlantsMap: fullHostPlants, deadLeafPlants, plantDetails, aliasToCanonical, resolvedYList } = buildHostPlantDataset(
    allProcessedInsects,
    ylistLite,
    plantProfiles,
    floraOccurrences,
    retainedPlantAccounts(),
  );
  attachPlantDiagnosticAccounts(plantDetails);
  write('ylist-lite.json', resolvedYList);
  const flowerVisitPlants = buildFlowerVisitPlantDataset(allProcessedInsects, resolvedYList);
  write('hostplants.json', fullHostPlants);
  write('plant-details.json', plantDetails);
  fs.rmSync(path.join(OUT_DIR, 'plant-profiles'), { recursive: true, force: true });
  const { plantDetailsLite, profileBuckets, profileCount } = splitPlantProfiles(plantDetails);
  profileBuckets.forEach((bucket, index) => writeQuiet(getPlantProfileBucketFile(index), bucket));
  console.log('[data-lite] wrote plant profile buckets', `buckets=${profileBuckets.length} profiles=${profileCount}`);
  write('plant-details-lite.json', plantDetailsLite);
  write('flower-visit-plants.json', flowerVisitPlants);
  write('dead-leaf-plants.json', deadLeafPlants);
  const summaryCounts = {
    ...Object.fromEntries(
      INSECT_COLLECTION_KEYS.map((key) => [key, processedCollections[key].length]),
    ),
    // 植物一覧・トップのタブと同じ規則（正規名へ統合し、食草・訪花の記録がある植物だけ）で数える
    hostPlants: countInsectLinkedPlants(mergePlantEntries({
      hostPlants: fullHostPlants,
      flowerVisitPlants,
      deadLeafPlants,
      plantDetails,
    })),
  };
  // Date.now() を版数にすると、Instagramだけの更新を含む毎デプロイで
  // 1.45MB超のデータURLが変わり、HTTP/IndexedDBキャッシュが全失効する。
  // 実際にランタイムへ渡す内容から安定した版数を作り、データが変わった時だけ更新する。
  const dataVersion = createHash('sha256')
    .update(JSON.stringify({
      slimmedCollections,
      catalogCollections,
      hostPlants: fullHostPlants,
      plantDetails,
      flowerVisitPlants,
      deadLeafPlants,
      aliasToCanonical,
      summaryCounts,
    }))
    .digest('hex')
    .slice(0, 16);
  const manifest = {
    counts: summaryCounts,
    version: dataVersion,
    speciesBuckets,
  };
  write('manifest.json', manifest);

  // Keep combined index for backward compatibility and fast single-fetch fallback
  const out = {
    ...slimmedCollections,
    hostPlants: fullHostPlants,
    plantDetails,
    flowerVisitPlants,
    deadLeafPlants,
    summaryCounts,
  };
  write('index.json', out);
  const fullDataset = {
    version: dataVersion,
    summaryCounts,
    ...processedCollections,
    hostPlants: fullHostPlants,
    flowerVisitPlants,
    deadLeafPlants,
    plantDetails,
    aliasToCanonical,
  };
  write('full-dataset.json', fullDataset);
  // トップの最初の48件（image-index.json が既にあれば。無ければ画像索引のビルド時に作られる）
  writeHomePreviewIfPossible(OUT_DIR);
}

build().catch(err => {
  console.error('[data-lite] failed:', err);
  process.exit(1);
});
