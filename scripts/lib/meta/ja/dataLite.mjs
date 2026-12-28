// アプリと同じデータ（data-lite）の参照。種ページのURLと植物の詳細をアプリの表示に合わせる。
import fs from 'fs';
import path from 'path';
import { buildInsectPath } from '../../../../src/utils/insectSlug.js';
import { INSECT_SECTION_CONFIGS } from '../../../../src/utils/siteTaxonomy.js';
import { hasReviewedAodamoIdentity, reviewedAodamoJaNames } from '../../aodamoReviewedRoutes.mjs';
import { DATA_LITE_DIR, ROOT } from '../config.mjs';

function readJsonOrEmpty(filePath) {
  try {
    if (!fs.existsSync(filePath)) return {};
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch (error) {
    console.warn(`[meta] JSON読み込み失敗: ${path.relative(ROOT, filePath)} (${error.message})`);
    return {};
  }
}

export const runtimeInsectRouteById = new Map();
for (const section of INSECT_SECTION_CONFIGS) {
  const runtimeInsects = readJsonOrEmpty(path.join(DATA_LITE_DIR, `${section.collectionKey}.json`));
  if (!Array.isArray(runtimeInsects)) continue;
  for (const insect of runtimeInsects) {
    const insectId = String(insect?.id || '').trim();
    const routeName = String(
      insect?.routeName || insect?.name || insect?.japaneseName || '',
    ).trim();
    const legacyName = String(insect?.name || insect?.japaneseName || '').trim();
    if (insectId && routeName) {
      runtimeInsectRouteById.set(insectId, {
        type: section.type,
        name: routeName,
        legacyName,
      });
    }
  }
}

export const plantDetailIndex = readJsonOrEmpty(path.join(DATA_LITE_DIR, 'plant-details.json'));

export function getPlantDetailForMeta(plantName) {
  const basePlantName = String(plantName || '').split(/[（(]/)[0].trim();
  if (basePlantName === 'コバノトネリコ' && hasReviewedAodamoIdentity(plantDetailIndex)) return plantDetailIndex.アオダモ;
  const fullWidth = String(plantName || '').replaceAll('(', '（').replaceAll(')', '）');
  return plantDetailIndex[plantName] || plantDetailIndex[fullWidth] || plantDetailIndex[basePlantName] || {};
}

// 同じ植物を指すと確かめた和名の組（アオダモとコバノトネリコ）。それ以外の植物では空
export function getReviewedPlantNames(plantName) {
  return reviewedAodamoJaNames(plantDetailIndex, plantName);
}

function buildRuntimeInsectPath(insect, fallbackType, locale) {
  const runtimeRoute = runtimeInsectRouteById.get(String(insect?.id || '').trim());
  const routeName = String(
    runtimeRoute?.name || insect?.routeName || insect?.name || insect?.japaneseName || '',
  ).trim();
  return buildInsectPath({
    id: insect?.id,
    type: runtimeRoute?.type || insect?.type || fallbackType,
    routeName,
    name: routeName,
  }, locale);
}

export function buildJapaneseInsectPath(insect, fallbackType = 'moth') {
  return buildRuntimeInsectPath(insect, fallbackType, 'ja');
}

export function buildEnglishInsectPath(insect, fallbackType = 'moth') {
  return buildRuntimeInsectPath(insect, fallbackType, 'en');
}
