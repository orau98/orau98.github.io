import { getAssetBase } from './assetPaths.js';
import {
  createSafePlantFilename,
  createSafeScientificPlantFilename,
  PLANT_IMAGE_SUFFIXES,
  plantImageNameMatchesBase,
} from './filename.js';

const ORIGINAL_EXTENSIONS = ['.jpg', '.JPG', '.jpeg', '.JPEG', '.png', '.PNG', '.webp', '.WEBP'];

// 画面に出す写真のURL。読み込めるものが見つかるまで前から順に試す
const buildCandidates = (name) => {
  const baseUrl = getAssetBase();
  const encodedName = encodeURIComponent(name);
  const originalCandidates = ORIGINAL_EXTENSIONS.map((ext) => `${baseUrl}images/plants/${encodedName}${ext}`);
  const variations = [
    `${baseUrl}images/resized/plants/${encodedName}.1024.jpg`,
    `${baseUrl}images/resized/plants/${encodedName}.1024.webp`,
    `${baseUrl}images/resized/plants/${encodedName}.1024.avif`,
    `${baseUrl}images/resized/plants/${encodedName}.640.jpg`,
    `${baseUrl}images/resized/plants/${encodedName}.640.webp`,
    ...originalCandidates,
  ];
  return Array.from(new Set(variations.filter(Boolean)));
};

// 拡大表示に使うURL（640px の縮小版は使わない）
const buildOriginalCandidates = (name) => {
  const baseUrl = getAssetBase();
  const encodedName = encodeURIComponent(name);
  return [
    `${baseUrl}images/resized/plants/${encodedName}.1024.jpg`,
    `${baseUrl}images/resized/plants/${encodedName}.1024.webp`,
    `${baseUrl}images/resized/plants/${encodedName}.1024.avif`,
    ...ORIGINAL_EXTENSIONS.map((ext) => `${baseUrl}images/plants/${encodedName}${ext}`),
  ];
};

const buildLabelFromSuffix = (suffix, fallback = '画像') => {
  if (!suffix) return '全体';
  const trimmed = String(suffix).replace(/^[_＿]+/, '');
  if (!trimmed) return '全体';
  return trimmed.replace(/[_＿]+/g, '・') || fallback;
};

/**
 * 植物の写真を、写真の索引（拡張子を除いたファイル名の一覧 nameIndex）から探す。正準名・別名・学名のどのファイル名でもよい。
 * 花、全体、その他の部位の順に並べ、同じ部位の写真は1枚だけにする。
 */
export const getPlantImages = (plantName, altNames = [], nameIndex = null, scientificName = '') => {
  const nameIndexSet = Array.isArray(nameIndex)
    ? new Set(nameIndex.filter(Boolean))
    : null;
  const hasUsableIndex = Boolean(nameIndexSet && nameIndexSet.size > 0);
  if (!hasUsableIndex) return [];

  const scientificBase = createSafeScientificPlantFilename(scientificName);
  const addBaseEntry = (map, lookupBase, displayBase) => {
    const normalizedBase = String(lookupBase || '').trim();
    if (!normalizedBase) return;
    if (!map.has(normalizedBase)) {
      map.set(normalizedBase, { lookupBase: normalizedBase, displayBase });
    }
  };
  const baseEntryMap = new Map();
  [plantName, ...altNames].filter(Boolean).forEach((name) => {
    const displayBase = plantName || name;
    const firstToken = String(name).split(/\s+/)[0];
    [
      name,
      firstToken,
      createSafePlantFilename(name),
      createSafePlantFilename(firstToken),
    ].forEach((candidate) => addBaseEntry(baseEntryMap, candidate, displayBase));
  });
  if (scientificBase) {
    addBaseEntry(baseEntryMap, scientificBase, plantName || scientificName || scientificBase);
  }
  const baseEntries = Array.from(baseEntryMap.values());
  const images = [];
  const flowerSuffixes = PLANT_IMAGE_SUFFIXES.filter(({ label }) => label === '花');
  const otherSuffixes = PLANT_IMAGE_SUFFIXES.filter(({ label }) => label !== '花');
  const suffixes = [...flowerSuffixes, { suffix: '', label: '全体' }, ...otherSuffixes];
  const addedNames = new Set();
  const addedSlots = new Set();

  const has = (fullName) => nameIndexSet.has(fullName);

  const resolveNameWithIndex = (base, suffix) => {
    if (!suffix) return has(base) ? base : null;
    const suffixCore = suffix.startsWith('_') ? suffix.slice(1) : suffix;
    const candidates = new Set();
    if (suffix.startsWith('_')) {
      candidates.add(`${base}${suffix}`);             // ASCII underscore
      candidates.add(`${base}＿${suffixCore}`);       // Full-width underscore
      if (suffixCore) candidates.add(`${base}${suffixCore}`); // No underscore
    } else {
      candidates.add(`${base}${suffix}`);
      if (suffixCore && suffixCore !== suffix) candidates.add(`${base}${suffixCore}`);
    }
    const hit = Array.from(candidates).find(name => has(name));
    return hit || null;
  };

  const buildSlotKey = (base, label, appliedSuffix = '') => {
    const baseKey = String(base || plantName || '').trim();
    const slotLabel = String(label || buildLabelFromSuffix(appliedSuffix || '') || '全体')
      .replace(/[_＿]+/g, '・')
      .trim();
    return `${baseKey}::${slotLabel}`;
  };

  const pushImage = (finalName, base, label, appliedSuffix = '') => {
    if (!finalName || addedNames.has(finalName)) return;
    const resolvedLabel = label || buildLabelFromSuffix(appliedSuffix || '');
    const slotKey = buildSlotKey(base, resolvedLabel, appliedSuffix);
    if (addedSlots.has(slotKey)) return;
    addedNames.add(finalName);
    addedSlots.add(slotKey);
    images.push({
      label: resolvedLabel,
      alt: `${base}${appliedSuffix ? ` (${label || buildLabelFromSuffix(appliedSuffix || '')})` : ''}`,
      slotKey,
      candidates: buildCandidates(finalName).slice(0, 12),
      originalCandidates: buildOriginalCandidates(finalName).slice(0, 8),
    });
  };

  baseEntries.forEach(({ lookupBase, displayBase }) => {
    suffixes.forEach(({ suffix, label }) => {
      const finalName = resolveNameWithIndex(lookupBase, suffix);
      if (finalName && has(finalName)) {
        const appliedSuffix = finalName.startsWith(lookupBase) ? finalName.slice(lookupBase.length) : '';
        pushImage(finalName, displayBase, label, appliedSuffix);
      }
    });
    // Include additional suffix variants present in the index (e.g., _紅葉)
    nameIndex
      .filter((name) => plantImageNameMatchesBase(name, lookupBase))
      .forEach((name) => {
        if (addedNames.has(name)) return;
        const suffixPart = name.startsWith(lookupBase) ? name.slice(lookupBase.length) : '';
        const label = buildLabelFromSuffix(suffixPart, '画像');
        pushImage(name, displayBase, label, suffixPart);
      });
  });
  return images;
};

// 写真欄が使う形にそろえる（candidateIndex: いま表示を試している候補の番号）
export const preparePlantGalleryImages = (images, plantName) => {
  if (!Array.isArray(images)) return [];
  const seenSlotKeys = new Set();
  return images.flatMap((image, idx) => {
    const candidates = Array.isArray(image.candidates) && image.candidates.length
      ? image.candidates
      : [image.src, image.srcJPG].filter(Boolean);
    const uniqueCandidates = Array.from(new Set(candidates.filter(Boolean)));
    const slotKey =
      String(image.slotKey || `${plantName || ''}::${image.label || image.alt || idx}`).trim();
    if (seenSlotKeys.has(slotKey)) {
      return [];
    }
    seenSlotKeys.add(slotKey);
    return [{
      ...image,
      id: image.id || `${image.alt || 'plant'}-${idx}`,
      slotKey,
      candidates: uniqueCandidates,
      modalSrc: Array.isArray(image.originalCandidates) && image.originalCandidates.length
        ? image.originalCandidates[0]
        : uniqueCandidates[0],
      candidateIndex: 0,
      finalSrc: uniqueCandidates[0],
    }];
  });
};
