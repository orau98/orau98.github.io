// 植物ページに載せる写真の選び方。英語ページは和名の前方一致で選ぶため、規則を共有しない。
import {
  comparePlantImageDisplayPriority,
  createSafePlantFilename,
  createSafeScientificPlantFilename,
  plantImageNameMatchesBase,
} from '../../../../src/utils/filename.js';
import { escapeHtml } from '../html.mjs';
import { buildPlantResizedImageUrl, buildResponsivePictureHtml, stripImageExtension } from '../images.mjs';
import { getPlantDetailForMeta } from './dataLite.mjs';
import { getPlantAliases } from './plantNames.mjs';

function normalizePlantImageCandidateBase(value = '') {
  return String(value || '')
    .split(/\s+/)[0]
    .trim();
}

function buildPlantImageLookupBases(plantName) {
  const names = new Set();
  const addName = (name) => {
    const raw = String(name || '').trim();
    if (!raw) return;
    const base = normalizePlantImageCandidateBase(raw);
    [raw, base, createSafePlantFilename(raw), createSafePlantFilename(base)]
      .filter(Boolean)
      .forEach((candidate) => names.add(candidate));
  };

  addName(plantName);

  const detail = getPlantDetailForMeta(plantName);
  (Array.isArray(detail.aliases) ? detail.aliases : []).forEach(addName);
  getPlantAliases(plantName).forEach(addName);

  const scientificBase = createSafeScientificPlantFilename(detail.scientificName || '');
  if (scientificBase) names.add(scientificBase);

  return Array.from(names).filter(Boolean);
}

export function getPlantImageFilesForMeta(plantName, allPlantImages) {
  if (!Array.isArray(allPlantImages) || allPlantImages.length === 0) return [];
  const lookupBases = buildPlantImageLookupBases(plantName);
  const matches = allPlantImages.filter((img) => {
    const rawBase = img.replace(/\.[^.]+$/i, '');
    return lookupBases.some((base) => plantImageNameMatchesBase(rawBase, base));
  });

  return Array.from(new Set(matches)).sort(comparePlantImageDisplayPriority);
}

export function buildPlantPictureHtml(img, altText) {
  const base = stripImageExtension(img);
  const picture = buildResponsivePictureHtml({ dir: 'plants', base, alt: altText, aboveFold: false });
  if (picture) return picture;
  // resized が見つからない場合のフォールバック
  const fileUrl = buildPlantResizedImageUrl(img);
  return `<img src="${escapeHtml(fileUrl)}" alt="${escapeHtml(altText)}" loading="lazy" decoding="async">`;
}
