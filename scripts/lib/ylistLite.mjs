// YList（植物の和名・別名・科・目の一覧）を、画面とページ生成が使う軽量な索引に組み立てる。
import { isUnambiguousPlantAlias, unambiguousPlantAliases } from '../../src/utils/plantNameUtils.js';
import { splitYListAliases } from '../../src/utils/ylistAliases.js';
import { cleanString } from './dataLiteBuilders.mjs';

const firstNonEmpty = (...values) => {
  for (const v of values) {
    const trimmed = cleanString(v);
    if (trimmed) return trimmed;
  }
  return '';
};

// targets（食草名の集合）が空でなければ、正規名か別名がそこに含まれる植物だけを載せる
export function buildYListLite(rows, targets) {
  const plants = {};
  const familiesMap = {};
  const ordersMap = {};
  const aliasToCanonical = {};

  rows.forEach(row => {
    const name = cleanString(row['和名']);
    if (!name) return;
    const aliases = splitYListAliases(row['別名'])
      // The species-level Rubus palmatus row lists both Japanese names.
      // Each variety also has its own accepted entry and must keep its own page.
      .filter(alias => alias && !(name === 'モミジイチゴ' && alias === 'ナガバモミジイチゴ'));
    const matchTarget = !targets?.size || targets.has(name) || aliases.some(a => targets.has(a));
    if (!matchTarget) return;

    const familyJp = firstNonEmpty(row['LAPGII::LAPG科名'], row['LAPG 科名'], row['Cronquist 科名'], row['Engler 科名']);
    const familyEn = firstNonEmpty(row['LAPGII::LAPG Family狭義'], row['LAPGII::LAPG Family広義'], row['LAPG Family'], row['Cronquist family'], row['Engler family']);
    const orderJp = firstNonEmpty(row['LAPGII::LAPG 目'], row['LAPGII::LAPG Order']);
    const orderEn = firstNonEmpty(row['LAPGII::LAPG Order']);
    let scientificName = cleanString(row['学名']);
    if (!scientificName) scientificName = cleanString(row['学名 withAuthor']);

    const current = plants[name] || { familyJp: '', familyEn: '', orderJp: '', orderEn: '', scientificName: '', aliases: [] };
    current.familyJp = current.familyJp || familyJp;
    current.familyEn = current.familyEn || familyEn;
    current.orderJp = current.orderJp || orderJp;
    current.orderEn = current.orderEn || orderEn;
    current.scientificName = current.scientificName || scientificName;
    const aliasSet = new Set([...(current.aliases || []), ...aliases]);
    current.aliases = Array.from(aliasSet);
    plants[name] = current;

    if (current.familyJp) {
      if (!familiesMap[current.familyJp]) familiesMap[current.familyJp] = [];
      if (!familiesMap[current.familyJp].includes(name)) familiesMap[current.familyJp].push(name);
    }
    if (current.orderJp) {
      if (!ordersMap[current.orderJp]) ordersMap[current.orderJp] = [];
      if (!ordersMap[current.orderJp].includes(name)) ordersMap[current.orderJp].push(name);
    }

    aliases.forEach(alias => {
      if (!aliasToCanonical[alias]) aliasToCanonical[alias] = name;
    });
  });

  return { plants, familiesMap, ordersMap, aliasToCanonical };
}

function normalizeScientificPlantAlias(name) {
  const trimmed = cleanString(name).replace(/\s+/g, ' ');
  if (!trimmed) return '';
  return trimmed
    .replace(/\s+(subsp\.|var\.|f\.)\s+[A-Za-z-]+.*$/i, '')
    .trim();
}

// 別の植物と紛れる別名を外し、1つの植物だけを指す学名を別名の索引に加える
export function augmentYListLiteWithScientificAliases(lite = {}) {
  const plants = Object.fromEntries(Object.entries(lite?.plants || {}).map(([name, detail]) => [
    name,
    { ...detail, aliases: (detail.aliases || []).filter(isUnambiguousPlantAlias) },
  ]));
  const scientificAliasBuckets = new Map();

  Object.entries(plants).forEach(([canonical, detail]) => {
    const scientificName = cleanString(detail?.scientificName);
    if (!canonical || !scientificName) return;
    const aliasCandidates = new Set([
      scientificName,
      normalizeScientificPlantAlias(scientificName),
    ].filter(Boolean));

    aliasCandidates.forEach((alias) => {
      if (!scientificAliasBuckets.has(alias)) {
        scientificAliasBuckets.set(alias, new Set());
      }
      scientificAliasBuckets.get(alias).add(canonical);
    });
  });

  const aliasToCanonical = unambiguousPlantAliases(lite?.aliasToCanonical);
  scientificAliasBuckets.forEach((canonicals, alias) => {
    if (canonicals.size !== 1) return;
    if (aliasToCanonical[alias]) return;
    aliasToCanonical[alias] = Array.from(canonicals)[0];
  });

  return {
    plants,
    familiesMap: lite?.familiesMap && typeof lite.familiesMap === 'object' ? lite.familiesMap : {},
    ordersMap: lite?.ordersMap && typeof lite.ordersMap === 'object' ? lite.ordersMap : {},
    aliasToCanonical,
  };
}
