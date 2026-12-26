// 関係図のノードに出す写真。候補のURLの並びと、その読み込み。
// 先頭の候補から読み込みを試すので、並び順で表示する写真が決まる
import { getAssetBase, getAssetVersionQuery } from './assetPaths.js';
import { createSafeScientificPlantFilename } from './filename.js';
import { normalizeNetworkPlantName } from './foodWebRecords.js';
import { buildResizedImageUrl } from './imageSrcset.js';
import { globalJapaneseToScientificMapping } from './insectImageMappings.js';
import { buildInsectImageBaseCandidates, resolveImageBaseCandidates } from './insectImageResolver.js';
import { toAliasList } from './plantListMerge.js';

const resizedInsectImageUrl = (filename, width) =>
  buildResizedImageUrl({ baseUrl: getAssetBase(), folder: 'insects', filename, width, query: getAssetVersionQuery() });

export const buildInsectImageUrls = (detail, { imageNames, imageExtensions, normalizedEntries }) => {
  if (!detail) return [];
  if (detail.image) {
    const rawUrl = String(detail.image);
    const match = rawUrl.match(/\/images\/insects\/([^/?#]+?)(?:\.[^.\/?#]+)(?:\?.*)?$/i);
    if (match) {
      const base = decodeURIComponent(match[1]);
      return [
        resizedInsectImageUrl(base, 640),
        resizedInsectImageUrl(base, 320),
        rawUrl,
      ];
    }
    return [detail.image];
  }

  const mappedFilename = globalJapaneseToScientificMapping.get(detail.name);
  const candidates = buildInsectImageBaseCandidates(detail, mappedFilename);
  const resolvedBases = resolveImageBaseCandidates(candidates, {
    imageExtensions,
    imageNames,
    normalizedEntries,
    includeUnresolved: false,
  });

  const urls = [];
  for (const base of resolvedBases) {
    urls.push(resizedInsectImageUrl(base, 320));
    urls.push(resizedInsectImageUrl(base, 640));
    urls.push(resizedInsectImageUrl(base, 1024));
    const sourceExtension = imageExtensions[base];
    if (typeof sourceExtension === 'string' && /^\.(?:jpe?g|png|webp|avif)$/i.test(sourceExtension)) {
      urls.push(`${getAssetBase()}images/insects/${encodeURIComponent(base)}${sourceExtension}${getAssetVersionQuery()}`);
    }
  }
  return urls;
};

// 植物名（別名を含む） → 学名から作った写真のファイル名。同じ名前が複数の植物にあれば先に出たほうを使う
export const buildPlantScientificBaseMap = (plantDetails) => {
  const map = new Map();
  Object.entries(plantDetails || {}).forEach(([name, detail]) => {
    const scientificBase = createSafeScientificPlantFilename(detail?.scientificName || '');
    if (!scientificBase) return;

    const aliases = toAliasList(detail?.aliases || detail?.aliasNames);

    [name, normalizeNetworkPlantName(name), ...aliases, ...aliases.map((alias) => normalizeNetworkPlantName(alias))]
      .filter(Boolean)
      .forEach((key) => {
        if (!map.has(key)) {
          map.set(key, scientificBase);
        }
      });
  });
  return map;
};

export const buildPlantImageUrls = (plantName, { plantImageNames, plantScientificBaseMap }) => {
  if (!plantName || plantImageNames.length === 0) return [];
  const norm = normalizeNetworkPlantName(plantName);
  const scientificBase =
    plantScientificBaseMap.get(plantName) ||
    plantScientificBaseMap.get(norm) ||
    null;
  const variants = [
    plantName,
    norm,
    plantName.replace(/＿/g, '_'),
    norm.replace(/＿/g, '_'),
    scientificBase,
  ].filter(Boolean);

  const hits = plantImageNames.filter(n => variants.some(v => v && n.startsWith(v)));
  if (hits.length === 0) return [];
  const assetBase = getAssetBase();
  const cacheBust = getAssetVersionQuery();
  const urls = [];
  hits.slice(0, 2).forEach(base => {
    urls.push(`${assetBase}images/resized/plants/${encodeURIComponent(base)}.1024.jpg${cacheBust}`);
    urls.push(`${assetBase}images/resized/plants/${encodeURIComponent(base)}.640.jpg${cacheBust}`);
    urls.push(`${assetBase}images/plants/${encodeURIComponent(base)}.jpg${cacheBust}`);
  });
  return urls;
};

// 写真を読み込み、読み終えた画像を持っておく。回線を一度に使わないよう、候補は1枚ずつ試す
export const createNetworkImageStore = (onLoad) => {
  const loadedImages = new Map();
  const loadingUrls = new Set();
  const failedUrls = new Set();

  const findLoaded = (candidates) => {
    const url = candidates?.find((candidate) => loadedImages.has(candidate));
    return url ? loadedImages.get(url) : null;
  };

  // 読み込み済みの候補があればその画像を返す。なければ、まだ失敗していない先頭の候補を読み込み始める
  const request = (candidates) => {
    if (typeof Image === 'undefined' || !candidates) return null;
    const loadedImage = findLoaded(candidates);
    if (loadedImage) return loadedImage;

    const nextUrl = candidates.find((u) => u && !failedUrls.has(u));
    if (!nextUrl || loadingUrls.has(nextUrl)) return null;
    loadingUrls.add(nextUrl);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadingUrls.delete(nextUrl);
      loadedImages.set(nextUrl, img);
      onLoad();
    };
    img.onerror = () => {
      loadingUrls.delete(nextUrl);
      failedUrls.add(nextUrl);
    };
    img.src = nextUrl;
    return null;
  };

  return { request, findLoaded };
};
