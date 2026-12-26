import {
  comparePlantImageDisplayPriority,
  createSafePlantFilename,
  createSafeScientificPlantFilename,
  groupPlantImageFilesByBase,
} from './filename.js';
import { resolveCanonicalPlantName } from './plantListMerge.js';
import { normalizePlantKey } from './plantNameUtils.js';

// 別名の記録がなくても、同じ植物の写真として使う名前
const PHOTO_SYNONYMS = {
  ビナンカズラ: ['サネカズラ'],
  サネカズラ: ['ビナンカズラ'],
};

// 名前（空白があれば最初の空白までも）を、そのままの形と写真のファイル名に使う形で試す
const getNameCandidates = (name) => {
  const base = (name || '').split(' ')[0];
  return [name, base, createSafePlantFilename(name), createSafePlantFilename(base)];
};

/**
 * 植物名 → 一覧に出す写真（拡張子なしのファイル名）の対応表。写真のない植物は含まない。
 * canonicalMaps は buildPlantCanonicalMaps の結果。
 */
export const buildPlantImageMap = ({ plantNames, plantDetails, plantImageFilenames, canonicalMaps }) => {
  if (!plantImageFilenames || plantImageFilenames.length === 0) return new Map();

  const map = new Map();

  const baseToFiles = groupPlantImageFilesByBase(plantImageFilenames);

  plantNames.forEach(plantName => {
    if (!plantName || plantName === '不明' || plantName.endsWith('科')) return;

    const detail = plantDetails[plantName] || {};
    const normalized = normalizePlantKey(plantName);
    // 一覧の統合と同じ正規名でも探し、「別名では写真が出るが正規名では出ない」逆転を防ぐ
    const canonicalName = resolveCanonicalPlantName(plantName, canonicalMaps, normalized);
    const aliases = Array.isArray(detail.aliases) ? detail.aliases : [];

    // Build candidate bases
    const candidates = new Set([
      plantName,
      plantName.split(' ')[0],
      normalized,
      normalized ? normalized.split(' ')[0] : null,
      createSafePlantFilename(plantName),
      createSafePlantFilename(plantName.split(' ')[0]),
      normalized ? createSafePlantFilename(normalized) : null,
      normalized ? createSafePlantFilename(normalized.split(' ')[0]) : null,
      createSafeScientificPlantFilename(detail.scientificName || ''),
      ...getNameCandidates(canonicalName),
      ...aliases.flatMap(getNameCandidates),
      ...(PHOTO_SYNONYMS[plantName] || []).flatMap(getNameCandidates),
    ].filter(Boolean));

    const matches = [];
    for (const candidate of candidates) {
      if (baseToFiles.has(candidate)) {
        matches.push(...baseToFiles.get(candidate));
      }
    }

    if (matches.length > 0) {
      matches.sort(comparePlantImageDisplayPriority);
      map.set(plantName, matches[0]);
    }
  });
  return map;
};
