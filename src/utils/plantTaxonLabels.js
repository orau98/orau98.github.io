import { compareLocalizedValues } from './localizedCompare.js';

// 植物の科・目の名前。データには和名とラテン名があり、URLの絞り込みの値は選んだときの言語の表記のまま残る。
// そのため照合は両方の名前で行い、画面には表示中の言語の名前を出す。

export const getPlantFamilyLabel = (detail = {}, isEnglish) => {
  const localized = (detail.family || detail.familyName || '').trim();
  const latin = (detail.familyLatin || '').trim();
  return isEnglish ? latin || localized : localized || latin;
};

const getPlantOrderLabel = (detail = {}, isEnglish) => {
  const localized = (detail.order || '').trim();
  const latin = (detail.orderLatin || '').trim();
  return isEnglish ? latin || localized : localized || latin;
};

// 以下の関数の rank（階級）は 'family' か 'order'
const RANKS = {
  family: {
    getNames: (detail) => [detail.family, detail.familyName, detail.familyLatin],
    getLabel: getPlantFamilyLabel,
  },
  order: {
    getNames: (detail) => [detail.order, detail.orderLatin],
    getLabel: getPlantOrderLabel,
  },
};

// ラテン名は出典により大文字小文字がゆれる（Rosaceae/ROSACEAE）ため、大小無視で照合する
export const matchesPlantTaxon = (detail, rank, name) =>
  RANKS[rank].getNames(detail)
    .map((value) => String(value || '').trim().toLowerCase())
    .filter(Boolean)
    .includes(name.trim().toLowerCase());

/** 絞り込み中の科・目の、表示中の言語での名前。データにない名前はそのまま返す */
export const localizePlantTaxon = (plantDetails, rank, name, isEnglish) => {
  const value = name.trim();
  if (!value) return '';
  const detail = Object.values(plantDetails).find((candidate) => matchesPlantTaxon(candidate, rank, value));
  return (detail && RANKS[rank].getLabel(detail, isEnglish)) || value;
};

/** 絞り込みの選択肢。大文字小文字だけが違う名前は1つにまとめる（ビルド側でも正規化しているが防御的に） */
export const getPlantTaxonOptions = (plantDetails, rank, isEnglish) => {
  const byKey = new Map();
  Object.values(plantDetails).forEach((detail) => {
    const label = RANKS[rank].getLabel(detail, isEnglish);
    if (!label || label === '不明') return;
    const key = label.toLowerCase();
    if (!byKey.has(key)) byKey.set(key, label);
  });
  return Array.from(byKey.values()).sort((a, b) => compareLocalizedValues(a, b, isEnglish));
};

/** 植物の数が多い順に、科の名前を8つまで */
export const getTopPlantFamilies = (plantNames, plantDetails, isEnglish) => {
  const counts = new Map();
  plantNames.forEach((plantName) => {
    const family = getPlantFamilyLabel(plantDetails[plantName] || {}, isEnglish);
    if (family && family !== '不明') counts.set(family, (counts.get(family) || 0) + 1);
  });
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || compareLocalizedValues(a[0], b[0], isEnglish))
    .slice(0, 8)
    .map(([family]) => family);
};
