import { getLocalizedTaxonomyLabel } from './englishNaming.js';
import { getInsectSeasonMonths } from './insectDetailNotes.js';
import { INSECT_SECTION_CONFIGS } from './siteTaxonomy.js';

// 植物ページの関連昆虫リストの絞り込み。
// 対象は呼び出し側が渡した「その植物に記録のある昆虫」だけで、全種の検索は行わない。
export const EMPTY_INSECT_FILTERS = Object.freeze({ group: '', family: '', month: 0, photo: false });

// 分類群のボタンとは別の「科・出現月・写真」の条件の数
export const countDetailFilters = ({ family, month, photo }) => [family, month, photo].filter(Boolean).length;

export const buildPlantInsectEntries = ({ withPhoto = [], withoutPhoto = [] }, locale = 'ja') => {
  const toEntry = (hasPhoto) => (insect) => {
    let months;
    return {
      insect,
      hasPhoto,
      group: insect.type || 'moth',
      family: getLocalizedTaxonomyLabel({
        locale,
        japaneseName: insect.classification?.familyJapanese || insect.family,
        scientificName: insect.classification?.family,
      }),
      // 出現月は記録文の解析が要るため、月の条件を使うときに初めて求める
      getMonths: () => (months ??= getInsectSeasonMonths(insect)),
    };
  };
  return [...withPhoto.map(toEntry(true)), ...withoutPhoto.map(toEntry(false))];
};

export const getInsectGroups = (entries) =>
  INSECT_SECTION_CONFIGS.filter(({ type }) => entries.some((entry) => entry.group === type));

export const filterPlantInsects = (entries, { group, family, month, photo }) => entries.filter((entry) =>
  (!group || entry.group === group) &&
  (!family || entry.family === family) &&
  (!photo || entry.hasPhoto) &&
  (!month || entry.getMonths().includes(month)));

// 分類群を切り替えたとき、そこに含まれない科の指定は外す（科だけが残って0種になるのを防ぐ）
export const switchInsectGroup = (entries, filters, group) => {
  const keepFamily = !group || entries.some((entry) => entry.group === group && entry.family === filters.family);
  return { ...filters, group, family: keepFamily ? filters.family : '' };
};

// [値, 種数] の一覧。選択中の値は0種になっても残す
const countValues = (entries, valuesOf, selected) => {
  const counts = new Map(selected ? [[selected, 0]] : []);
  entries.flatMap(valuesOf).filter((value) => value && value !== '不明')
    .forEach((value) => counts.set(value, (counts.get(value) || 0) + 1));
  return [...counts];
};

// 選択肢に添える種数は、選んだときの結果と一致するよう、ほかの条件で絞った昆虫から数える
export const getInsectFilterOptions = (entries, filters) => {
  const anyFamily = filterPlantInsects(entries, { ...filters, family: '' });
  const anyMonth = filterPlantInsects(entries, { ...filters, month: 0 });
  return {
    families: countValues(anyFamily, (entry) => entry.family, filters.family)
      .sort(([nameA, a], [nameB, b]) => b - a || nameA.localeCompare(nameB, 'ja')),
    months: countValues(anyMonth, (entry) => entry.getMonths(), filters.month).sort(([a], [b]) => a - b),
    photoCount: filterPlantInsects(entries, { ...filters, photo: true }).length,
    // 月で絞ると、出現月の記録がない昆虫は候補から外れる。見落とさないよう数を伝える
    undatedCount: filters.month ? anyMonth.filter((entry) => !entry.getMonths().length).length : 0,
  };
};
