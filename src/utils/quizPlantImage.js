import {
  buildPlantImageFilename,
  createSafePlantFilename,
  createSafeScientificPlantFilename,
  splitFilenameBase,
} from './filename.js';

// 写真の部位の優先順。'' は部位の付かないファイル
const PREFERRED_SUFFIXES = ['', '葉表', '葉', '葉裏', '花', '実', '樹皮'];

/** クイズに出す植物の写真のファイル名を1つ選ぶ。和名・学名のファイルを優先順に探し、無ければ '' */
export const resolveQuizPlantImageFilename = ({ plantName, plantDetails = {}, plantImageFilenames = [] }) => {
  const detail = plantDetails[plantName] || {};
  const baseCandidates = [
    createSafePlantFilename(plantName),
    createSafeScientificPlantFilename(detail.scientificName),
    plantName,
  ].filter(Boolean);
  const filenameSet = new Set(plantImageFilenames);

  for (const base of baseCandidates) {
    for (const suffix of PREFERRED_SUFFIXES) {
      const candidate = buildPlantImageFilename(base, suffix);
      if (filenameSet.has(candidate)) return candidate;
    }
  }

  for (const base of baseCandidates) {
    const match = plantImageFilenames.find((filename) => {
      const splitBase = splitFilenameBase(filename);
      return splitBase === base || filename === base || filename.startsWith(`${base}_`);
    });
    if (match) return match;
  }
  return '';
};
