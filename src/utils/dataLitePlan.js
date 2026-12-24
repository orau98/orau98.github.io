import { buildDeadLeafMap, buildFlowerVisitMap } from './flowerVisitPlants.js';
import {
  getImmediateInsectCollectionKeys,
  getInsectDetailCollectionKey,
  getInsectDetailRecordRequest,
  getRequiredFullCollectionKeys,
  shouldLoadInsectPartitionsImmediately,
  shouldLoadPlantPartitionsImmediately,
  hasPlantScientificSearch,
} from './insectDataLoading.js';
import {
  INSECT_COLLECTION_KEYS,
  createEmptyInsectCollections,
} from './siteTaxonomy.js';

export const buildAppVersionSuffix = ({
  isDevelopment = false,
  buildId = '',
  now = Date.now(),
} = {}) => {
  if (isDevelopment) return `?v=${now}`;
  return buildId ? `?v=${encodeURIComponent(buildId)}` : '';
};

export const buildPartitionVersionSuffix = ({
  isDevelopment = false,
  manifestVersion = '',
  now = Date.now(),
} = {}) => {
  if (isDevelopment) return `?v=${now}`;
  return manifestVersion ? `?v=${manifestVersion}` : '';
};

export const buildDataLiteAssetUrl = (
  baseUrl = '/',
  relativePath = '',
  versionSuffix = '',
) => `${baseUrl}assets/data-lite/${relativePath}${versionSuffix}`;

export const buildLiteSummaryCounts = (lite = {}) => ({
  moths: Array.isArray(lite.moths) ? lite.moths.length : 0,
  butterflies: Array.isArray(lite.butterflies) ? lite.butterflies.length : 0,
  beetles: Array.isArray(lite.beetles) ? lite.beetles.length : 0,
  longhornbeetles: Array.isArray(lite.longhornbeetles)
    ? lite.longhornbeetles.length
    : 0,
  barkbeetles: Array.isArray(lite.barkbeetles) ? lite.barkbeetles.length : 0,
  leafbeetles: Array.isArray(lite.leafbeetles) ? lite.leafbeetles.length : 0,
  aphids: Array.isArray(lite.aphids) ? lite.aphids.length : 0,
  hostPlants:
    lite.hostPlants && typeof lite.hostPlants === 'object'
      ? Object.keys(lite.hostPlants).length
      : 0,
});

export const isLiteIndexPayload = (payload) =>
  Boolean(
    payload &&
      Array.isArray(payload.moths) &&
      Array.isArray(payload.butterflies),
  );

export const normalizeDatasetPayload = (data = {}) => {
  const collections = createEmptyInsectCollections(
    (key) => (Array.isArray(data[key]) ? data[key] : []),
  );
  const hostPlants = data.hostPlants || {};
  const insects = INSECT_COLLECTION_KEYS.flatMap((key) => collections[key]);
  const deadLeafPlants = data.deadLeafPlants || buildDeadLeafMap(insects);
  const flowerVisitPlants =
    data.flowerVisitPlants ||
    buildFlowerVisitMap(insects);
  const hasAny =
    INSECT_COLLECTION_KEYS.reduce(
      (total, key) => total + collections[key].length,
      0,
    ) > 0 || Object.keys(hostPlants).length > 0;

  return {
    collections,
    hostPlants,
    flowerVisitPlants,
    deadLeafPlants,
    plantDetails: data.plantDetails || {},
    summaryCounts: data.summaryCounts || null,
    hasAny,
  };
};

export const normalizePlantPartitions = ({
  hostMap,
  plantDetails,
  flowerVisitPlants,
  deadLeafPlants,
} = {}) => {
  if (!hostMap || typeof hostMap !== 'object') return null;
  return {
    hostMap,
    deadLeafPlants: deadLeafPlants && typeof deadLeafPlants === 'object' ? deadLeafPlants : {},
    plantDetails:
      plantDetails && typeof plantDetails === 'object' ? plantDetails : {},
    flowerVisitPlants:
      flowerVisitPlants && typeof flowerVisitPlants === 'object'
        ? flowerVisitPlants
        : {},
  };
};

export const getCollectionPartitionFile = (
  collectionKey,
  detailLevel = 'catalog',
) =>
  detailLevel === 'full'
    ? `${collectionKey}.json`
    : `catalog/${collectionKey}.json`;

export const selectCollectionKeysToLoad = (
  requestedKeys = INSECT_COLLECTION_KEYS,
  loadedLevels = new Map(),
  detailLevel = 'catalog',
) => {
  const knownKeys = new Set(INSECT_COLLECTION_KEYS);
  return requestedKeys.filter((key) => {
    if (!knownKeys.has(key)) return false;
    const currentLevel = loadedLevels.get(key);
    return !currentLevel || (detailLevel === 'full' && currentLevel !== 'full');
  });
};

export const isDatasetCacheComplete = (loadedLevels, plantPayload) =>
  loadedLevels.size === INSECT_COLLECTION_KEYS.length &&
  Boolean(plantPayload?.hostMap);

export const planInitialDataLoad = ({
  pathname = '/',
  search = '',
  cacheLoaded = false,
  cachedVersion = null,
  manifestVersion = null,
} = {}) => {
  const params =
    search instanceof URLSearchParams
      ? search
      : new URLSearchParams(String(search || '').replace(/^\?/, ''));
  const loadPlantsImmediately = shouldLoadPlantPartitionsImmediately(
    pathname,
    params,
  );
  const cacheVersionMismatch = Boolean(
    cacheLoaded &&
      cachedVersion &&
      manifestVersion &&
      manifestVersion !== cachedVersion,
  );
  const loadTypesImmediately =
    cacheVersionMismatch ||
    shouldLoadInsectPartitionsImmediately(pathname, params);
  // クイズ等、完全データが必須の分類はcatalogを経由せず直接fullを取る（二重取得しない）
  const requiredFullCollectionKeys = getRequiredFullCollectionKeys(pathname);
  const immediateCollectionKeys = (cacheVersionMismatch
    ? [...INSECT_COLLECTION_KEYS]
    : getImmediateInsectCollectionKeys(pathname)
  ).filter((key) => !requiredFullCollectionKeys.includes(key));
  const detailCollectionKey = getInsectDetailCollectionKey(pathname);

  return {
    loadPlantsImmediately,
    loadPlantProfilesImmediately: !loadPlantsImmediately && hasPlantScientificSearch(params.get('q')),
    loadTypesImmediately,
    cacheVersionMismatch,
    immediateCollectionKeys,
    immediateDetailLevel:
      immediateCollectionKeys.length === 1 ? 'full' : 'catalog',
    followUpFullKey:
      loadTypesImmediately &&
      detailCollectionKey &&
      immediateCollectionKeys.length > 1
        ? detailCollectionKey
        : null,
    requiredFullCollectionKeys,
    // 詳細ページはまず該当種1件だけを読む（分類まるごとの完全データは読まない）
    detailRecord: getInsectDetailRecordRequest(pathname),
  };
};

export const getDetailRecordStateKey = ({ collectionKey, routeKey } = {}) =>
  `${collectionKey}:${routeKey}`;

// Readiness describes the route's requirements, never the number of nonempty arrays.
// An empty, successfully fetched partition is ready; one fetched classification is not seven.
export const isRouteDataReady = (state, pathname = '/', search = '') => {
  const plan = planInitialDataLoad({ pathname, search });
  const levels = state?.collectionLevels || {};
  const detail = plan.detailRecord;
  // 該当種の完全な1件が届いていれば、その分類の完全データ（full）を待たない
  const detailReady = !detail || levels[detail.collectionKey] === 'full' ||
    state?.detailRecords?.[getDetailRecordStateKey(detail)] === true;
  return (!plan.loadPlantsImmediately || state?.plantsReady === true) &&
    (!plan.loadTypesImmediately || plan.immediateCollectionKeys.every((key) =>
      levels[key] === 'full' ||
      (detail && key === detail.collectionKey && plan.immediateDetailLevel === 'full' && detailReady) ||
      (plan.immediateDetailLevel === 'catalog' && levels[key] === 'catalog'))) &&
    detailReady &&
    plan.requiredFullCollectionKeys.every((key) => levels[key] === 'full');
};

export const getRouteDataError = (state, pathname = '/') => {
  const detailKey = getInsectDetailCollectionKey(pathname);
  const requiredFullKeys = getRequiredFullCollectionKeys(pathname);
  return Object.entries(state?.errors || {}).find(([key]) =>
    state?.errorLevels?.[key] !== 'full' || key === detailKey ||
    requiredFullKeys.includes(key))?.[1] || null;
};
