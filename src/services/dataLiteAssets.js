import fetchWithRetryShared from '../utils/fetchWithRetry.js';
import { buildDataLiteAssetUrl } from '../utils/dataLitePlan.js';
import { getPlantProfileBucketFile } from '../utils/speciesRecordKey.js';

/**
 * 画面の途中で追加の小さなデータ（植物プロフィール本文など）を読むための共通口。
 * 版数（?v=）はAppがmanifestを読んだ時点で設定し、本体データと同じ版のファイルを取る。
 */
let versionSuffix = '';
const cache = new Map();
const assetUrl = (file) => buildDataLiteAssetUrl(import.meta.env?.BASE_URL || '/', file, versionSuffix);

export const setDataLiteVersionSuffix = (suffix = '') => {
  const nextSuffix = suffix || '';
  if (nextSuffix === versionSuffix) return;
  versionSuffix = nextSuffix;
  cache.clear();
};

export const fetchDataLiteJson = (file) => {
  const url = assetUrl(file);
  const cached = cache.get(url);
  if (cached) return cached.promise;
  // 古い要求が後から成功しても、書き込み先はその要求自身のエントリだけ。
  const entry = { data: undefined, promise: null };
  entry.promise = fetchWithRetryShared(url, { cache: import.meta.env?.DEV ? 'no-store' : 'default' }, { retries: 3, delay: 300 })
    .then(async (response) => {
      if (!response?.ok) throw new Error(`Dataset request failed: ${file} (${response?.status})`);
      entry.data = await response.json();
      return entry.data;
    })
    .catch((error) => {
      if (cache.get(url) === entry) cache.delete(url);
      throw error;
    });
  cache.set(url, entry);
  return entry.promise;
};

const profileInBucket = (bucket, plantName) => {
  const profile = bucket?.[plantName];
  return profile && typeof profile === 'object' ? profile : null;
};

const profileBucketFile = (profileRef) => {
  const number = Number(profileRef);
  return Number.isInteger(number) && number > 0 ? getPlantProfileBucketFile(number - 1) : null;
};

/**
 * 植物プロフィール本文を返す。plantDetails の profile が
 * - オブジェクト（完全データ・旧キャッシュ）ならそのまま
 * - 数値（軽量版: バケット番号+1）なら plant-profiles/ から読む
 */
export const loadPlantProfile = async (plantName, profileRef) => {
  if (profileRef && typeof profileRef === 'object') return profileRef;
  const file = profileBucketFile(profileRef);
  if (!plantName || !file) return null;
  const bucket = await fetchDataLiteJson(file);
  return profileInBucket(bucket, plantName);
};

/** 既に読み終えていれば同期で本文を返す（未取得なら undefined）。初回描画から解説を出して表示のずれを防ぐ */
export const getCachedPlantProfile = (plantName, profileRef) => {
  if (profileRef && typeof profileRef === 'object') return profileRef;
  const file = profileBucketFile(profileRef);
  if (!file) return undefined;
  const bucket = cache.get(assetUrl(file))?.data;
  if (!bucket || typeof bucket !== 'object') return undefined;
  return profileInBucket(bucket, plantName);
};

/** 植物ページを開いたら、ページの描画を待たずに解説本文の取得を始める */
export const prefetchPlantProfile = (plantName, profileRef) => {
  if (!plantName || !profileRef || typeof profileRef === 'object') return;
  loadPlantProfile(plantName, profileRef).catch(() => {});
};
