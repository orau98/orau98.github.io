import { useEffect, useRef, useState } from 'react';
import { setDataLiteVersionSuffix } from '../services/dataLiteAssets';
import { createDataPartitionLoader, isCompleteDatasetPayload } from '../services/dataPartitionLoader';
import { loadDatasetFromCache, saveDatasetToCache } from '../services/datasetCache';
import {
  buildAppVersionSuffix,
  buildDataLiteAssetUrl,
  buildLiteSummaryCounts,
  buildPartitionVersionSuffix,
  planInitialDataLoad,
  isRouteDataReady,
  getRouteDataError,
} from '../utils/dataLitePlan';
import fetchWithRetryShared from '../utils/fetchWithRetry';
import {
  getInsectDetailCollectionKey,
  isHomePreviewRoute,
  shouldLoadInsectPartitionsImmediately,
} from '../utils/insectDataLoading';
import logger from '../utils/logger';
import { shouldDeferHeavyWork } from '../utils/deviceConstraints';
import { INSECT_COLLECTION_KEYS, isExplorerRoutePath } from '../utils/siteTaxonomy';

const APP_BUILD_ID = typeof __APP_BUILD_ID__ !== 'undefined' ? String(__APP_BUILD_ID__) : '';

/**
 * 図鑑のデータ（昆虫の各分類・植物・花・枯葉）を読み込み、表示中の画面に要る分が揃ったかを管理する。
 * - 分割ファイルから、画面に要る分だけを読む。画面を移ったら足りない分を読み足す
 * - 前回保存した控え（IndexedDB）は、データの版が同じときだけ使う
 * - 分割ファイルで揃わないときは、全部入りの一括ファイルに切り替える
 * dataset は画面へ渡す値の束。束は描画のたびに作り直すが、中の値は新しいデータが届くまで同じ参照のまま。
 */
export default function useCatalogDataset(location) {
  const [moths, setMoths] = useState([]);
  const [butterflies, setButterflies] = useState([]);
  const [beetles, setBeetles] = useState([]);
  const [longhornbeetles, setLonghornbeetles] = useState([]);
  const [barkbeetles, setBarkbeetles] = useState([]);
  const [leafbeetles, setLeafbeetles] = useState([]);
  const [aphids, setAphids] = useState([]);
  const [hostPlants, setHostPlants] = useState({});
  const [flowerVisitPlants, setFlowerVisitPlants] = useState({});
  const [deadLeafPlants, setDeadLeafPlants] = useState({});
  const [plantDetails, setPlantDetails] = useState({});
  const [loading, setLoading] = useState(true);
  // 初回データ読み込みの実進捗（LoadingBarに渡す。0-100）
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadError, setLoadError] = useState(null);
  const [summaryCounts, setSummaryCounts] = useState(null);
  // トップの最初の48件（全分類のデータより先に届く小さな先読み）
  const [homePreview, setHomePreview] = useState(null);
  const partitionLoaderRef = useRef(null);
  const [partitionState, setPartitionState] = useState({ collectionLevels: {}, plantsReady: false, errors: {} });
  const [loaderGeneration, setLoaderGeneration] = useState(0);
  const routeLocationRef = useRef(location);
  routeLocationRef.current = location;
  const ensureTypesLoaderRef = useRef(null);
  const ensurePlantsLoaderRef = useRef(null);
  const fetchDataRef = useRef(null);
  const fetchSeqRef = useRef(0);
  const fetchAbortRef = useRef(null);
  const insectDataLoadTimerRef = useRef(null);
  const insectDataLoadScheduledRef = useRef(false);
  const insectDataInteractionCleanupRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    let installedLoaderId = 0;
    const setters = { moths: setMoths, butterflies: setButterflies, beetles: setBeetles,
      longhornbeetles: setLonghornbeetles, barkbeetles: setBarkbeetles,
      leafbeetles: setLeafbeetles, aphids: setAphids };
    const fetchData = async (cached = null) => {
      const fetchId = ++fetchSeqRef.current;
      fetchAbortRef.current?.abort();
      const controller = new AbortController();
      fetchAbortRef.current = controller;
      const isCurrent = () => !cancelled && !controller.signal.aborted && fetchId === fetchSeqRef.current;
      const base = import.meta.env.BASE_URL || '/';
      const appSuffix = buildAppVersionSuffix({ isDevelopment: import.meta.env.DEV, buildId: APP_BUILD_ID });
      const cacheMode = import.meta.env.DEV ? 'no-store' : 'default';
      setLoadError(null);
      setLoading(true);
      setLoadProgress(10);
      const readJson = async (file, suffix) => {
        const response = await fetchWithRetryShared(
          buildDataLiteAssetUrl(base, file, suffix),
          { cache: cacheMode, signal: controller.signal },
          { retries: 4, delay: 300 },
        );
        if (!response?.ok) throw new Error(`Dataset request failed: ${file} (${response?.status})`);
        return response.json();
      };
      const installLoader = (suffix, version, counts, initialPayload = null, speciesBuckets = null) => {
        const loaderId = ++installedLoaderId;
        const isActive = () => isCurrent() && loaderId === installedLoaderId;
        setDataLiteVersionSuffix(suffix);
        const loader = createDataPartitionLoader({
          readJson: (file) => readJson(file, suffix),
          initialPayload,
          summaryCounts: counts,
          speciesBuckets,
          isActive,
          onCollection: (key, records) => setters[key](records),
          onPlants: (plants) => {
            if (plants.hostPlants) setHostPlants(plants.hostPlants);
            if (plants.plantDetails) setPlantDetails(plants.plantDetails);
            if (plants.flowerVisitPlants) setFlowerVisitPlants(plants.flowerVisitPlants);
            if (plants.deadLeafPlants) setDeadLeafPlants(plants.deadLeafPlants);
          },
          onState: (state) => {
            setPartitionState(state);
          },
          onComplete: (payload) => {
            if (shouldDeferHeavyWork()) return;
            const save = () => {
              // A superseded bootstrap/manifest must never write a stale cache.
              if (isActive()) saveDatasetToCache(version, payload).catch(() => {});
            };
            if ('requestIdleCallback' in window) window.requestIdleCallback(save, { timeout: 10000 });
            else window.setTimeout(save, 3000);
          },
        });
        partitionLoaderRef.current = loader;
        ensureTypesLoaderRef.current = loader.ensureTypes;
        ensurePlantsLoaderRef.current = loader.ensurePlants;
        setSummaryCounts(counts);
        setLoaderGeneration((value) => value + 1);
        setLoading(false);
        return loader;
      };
      let suffix = appSuffix;
      let manifestVersion = null;
      try {
        const manifest = await readJson('manifest.json', appSuffix);
        if (!isCurrent()) return;
        if (!manifest?.counts || !manifest.version) throw new Error('Invalid dataset manifest');
        manifestVersion = manifest.version;
        suffix = buildPartitionVersionSuffix({ isDevelopment: import.meta.env.DEV, manifestVersion: manifest.version });
        // Only a complete cache from this exact dataset version may seed readiness.
        const seed = cached?.version === manifest.version && isCompleteDatasetPayload(cached?.payload)
          ? cached.payload : null;
        const { pathname, search } = routeLocationRef.current;
        // トップでは、全分類のデータ（約500KB）と並行して最初の48件（数KB）を取り、先に表示する。
        // 版が一致するものだけ使い、失敗しても通常の読み込みには影響させない
        if (!seed && isHomePreviewRoute(pathname, search)) {
          readJson('catalog/home-preview.json', suffix)
            .then((preview) => {
              if (isCurrent() && preview?.version === manifest.version && Array.isArray(preview.records)) {
                setHomePreview(preview);
              }
            })
            .catch(() => {});
        }
        const loader = installLoader(suffix, manifest.version, manifest.counts, seed,
          manifest.speciesBuckets || null);
        setLoadProgress(35);
        await loader.ensurePlan(planInitialDataLoad({ pathname, search }));
        if (!isCurrent()) return;
        if (isRouteDataReady(loader.getState(), pathname, search)) {
          setLoadProgress(100);
          return;
        }
      } catch (error) {
        if (!isCurrent()) return;
        logger.debug('Split dataset unavailable:', error);
      }
      // Identical normalization/readiness rules for split files, cache and fallback.
      for (const file of ['full-dataset.json', 'index.json']) {
        try {
          const payload = await readJson(file, suffix);
          if (!isCurrent()) return;
          if (!isCompleteDatasetPayload(payload)) throw new Error(`Incomplete dataset: ${file}`);
          if (payload.version && manifestVersion && payload.version !== manifestVersion) {
            throw new Error('Combined dataset version mismatch');
          }
          // A user retry/navigation may have recovered while the fallback was
          // in flight. Keep that loader and its successful full upgrades.
          const recoveredRoute = routeLocationRef.current;
          if (partitionLoaderRef.current && isRouteDataReady(partitionLoaderRef.current.getState(),
            recoveredRoute.pathname, recoveredRoute.search)) {
            setLoadError(null);
            setLoadProgress(100);
            return;
          }
          const loader = installLoader(suffix, payload.version || null,
            payload.summaryCounts || buildLiteSummaryCounts(payload), payload);
          const { pathname, search } = routeLocationRef.current;
          await loader.ensurePlan(planInitialDataLoad({ pathname, search }));
          if (!isCurrent()) return;
          if (isRouteDataReady(loader.getState(), pathname, search)) {
            setLoadProgress(100);
            return;
          }
        } catch (error) {
          if (!isCurrent()) return;
          logger.debug('Combined dataset unavailable:', error);
        }
      }
      if (isCurrent()) {
        setLoading(false);
        const currentRoute = routeLocationRef.current;
        if (partitionLoaderRef.current && isRouteDataReady(partitionLoaderRef.current.getState(),
          currentRoute.pathname, currentRoute.search)) setLoadError(null);
        else setLoadError(new Error('Required dataset partitions unavailable'));
      }
    };
    fetchDataRef.current = fetchData;
    // A broken IndexedDB connection must not block network loading indefinitely.
    let cacheTimer;
    const cacheTimeout = new Promise((resolve) => { cacheTimer = window.setTimeout(() => resolve(null), 1500); });
    Promise.race([loadDatasetFromCache().catch(() => null), cacheTimeout])
      .then((cached) => {
        window.clearTimeout(cacheTimer);
        if (!cancelled) return fetchData(cached);
      });
    return () => {
      cancelled = true;
      window.clearTimeout(cacheTimer);
      fetchAbortRef.current?.abort();
      fetchDataRef.current = null;
      partitionLoaderRef.current = null;
      ensureTypesLoaderRef.current = null;
      ensurePlantsLoaderRef.current = null;
      if (insectDataLoadTimerRef.current) window.clearTimeout(insectDataLoadTimerRef.current);
      insectDataInteractionCleanupRef.current?.();
      insectDataInteractionCleanupRef.current = null;
    };
  }, []);

  const routeDataReady = isRouteDataReady(partitionState, location.pathname, location.search);
  const readyExplorerPathRef = useRef(null);
  // Keep an already rendered plant-search input mounted while its new URL
  // starts background insect catalog loading. A cold direct query or a
  // different path still waits for its normal required data.
  useEffect(() => {
    if (!isExplorerRoutePath(location.pathname)) readyExplorerPathRef.current = null;
    else if (routeDataReady && !loading) readyExplorerPathRef.current = location.pathname;
    else if (readyExplorerPathRef.current !== location.pathname) readyExplorerPathRef.current = null;
  }, [location.pathname, routeDataReady, loading]);
  const keepPlantSearch = !routeDataReady && partitionState.plantsReady &&
    readyExplorerPathRef.current === location.pathname &&
    isExplorerRoutePath(location.pathname) &&
    new URLSearchParams(location.search).get('tab') === 'plants';

  // Reconcile every route, including recovery without a navigation event.
  useEffect(() => {
    const loader = partitionLoaderRef.current;
    let cancelled = false;
    loader?.ensurePlan(planInitialDataLoad({
      pathname: location.pathname, search: location.search,
    })).then(() => {
      // The main species account needs only its full partition, but related
      // species and the network require catalogs from every classification.
      if (!cancelled && getInsectDetailCollectionKey(location.pathname) &&
          isRouteDataReady(loader.getState(), location.pathname, location.search)) loader.ensureTypes();
    });
    return () => { cancelled = true; };
  }, [location.pathname, location.search, loaderGeneration, routeDataReady]);

  const visibleLoadError = loadError || getRouteDataError(partitionState, location.pathname);
  const insectPartitionsReady = INSECT_COLLECTION_KEYS.every(
    (key) => Boolean(partitionState.collectionLevels[key]),
  );

  const clearScheduledInsectDataLoad = () => {
    if (insectDataLoadTimerRef.current && typeof window !== 'undefined') {
      window.clearTimeout(insectDataLoadTimerRef.current);
      insectDataLoadTimerRef.current = null;
    }
    insectDataInteractionCleanupRef.current && insectDataInteractionCleanupRef.current();
    insectDataInteractionCleanupRef.current = null;
    insectDataLoadScheduledRef.current = false;
  };

  const runInsectDataLoad = () => {
    clearScheduledInsectDataLoad();
    try {
      ensureTypesLoaderRef.current && ensureTypesLoaderRef.current();
    } catch {}
  };

  const currentRouteNeedsInsectsImmediately = () => {
    try {
      const params = new URLSearchParams(location.search || '');
      return shouldLoadInsectPartitionsImmediately(location.pathname || '/', params);
    } catch {
      return true;
    }
  };

  // すぐには要らない画面では、最初の操作か1.8秒後まで遅らせる。
  // useCallback で固定しない: 一覧の effect は、この関数が作り直されるたびに要求し直す
  const triggerInsectsDataLoad = ({ immediate = false } = {}) => {
    if (immediate || currentRouteNeedsInsectsImmediately()) {
      runInsectDataLoad();
      return;
    }
    if (insectDataLoadScheduledRef.current || typeof window === 'undefined') return;
    insectDataLoadScheduledRef.current = true;

    const handleInteraction = () => runInsectDataLoad();
    const events = ['pointerdown', 'keydown', 'scroll'];
    events.forEach((eventName) => {
      window.addEventListener(eventName, handleInteraction, { once: true, passive: true });
    });
    insectDataInteractionCleanupRef.current = () => {
      events.forEach((eventName) => {
        window.removeEventListener(eventName, handleInteraction);
      });
    };
    insectDataLoadTimerRef.current = window.setTimeout(runInsectDataLoad, 1800);
  };

  const triggerPlantsDataLoad = () => {
    try {
      ensurePlantsLoaderRef.current && ensurePlantsLoaderRef.current();
    } catch {}
  };

  const retryDataLoad = async () => {
    if (fetchDataRef.current) {
      if (partitionLoaderRef.current) {
        setLoadError(null);
        const loader = partitionLoaderRef.current;
        await loader.retryFailures(planInitialDataLoad({
          pathname: location.pathname, search: location.search,
        }));
        const currentRoute = routeLocationRef.current;
        loader.ensurePlan(planInitialDataLoad({
          pathname: currentRoute.pathname, search: currentRoute.search,
        }));
      } else fetchDataRef.current();
    }
  };

  return {
    dataset: {
      moths, butterflies, beetles, longhornbeetles, barkbeetles, leafbeetles, aphids,
      hostPlants, flowerVisitPlants, deadLeafPlants, plantDetails,
    },
    summaryCounts,
    homePreview,
    loading,
    loadProgress,
    visibleLoadError,
    routeDataReady,
    keepPlantSearch,
    insectPartitionsReady,
    plantPartitionsReady: partitionState.plantsReady,
    plantProfilesStatus: partitionState.plantProfilesReady ? 'ready' : partitionState.errors?.plantDetails ? 'error' : 'loading',
    triggerInsectsDataLoad,
    triggerPlantsDataLoad,
    retryDataLoad,
  };
}
