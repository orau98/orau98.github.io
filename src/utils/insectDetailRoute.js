import { splitJapaneseNameAliases } from './insectNameAliases.js';
import { decodeSlug, findInsectByRouteName, slugifyInsectName } from './insectSlug.js';
import { INSECT_SECTION_CONFIGS } from './siteTaxonomy.js';

const previousIds = new Map([
  ['catalog-3123', 'species-4601'], // アオバシャチホコ
  ['catalog-3586', 'species-6115'], // アズサキリガ
]);

export function getInsectDetailRoute(params) {
  const section = INSECT_SECTION_CONFIGS.find(({ detailParam }) => params[detailParam]);
  return section
    ? { routeType: section.type, rawRouteParam: params[section.detailParam] }
    : { routeType: '', rawRouteParam: '' };
}

// IDでの参照は分類変更後も有効。和名や学名は、まずURLの分類群の中で照合する。
export function resolveInsectDetail(insects, rawRouteParam, routeType) {
  const decoded = decodeSlug(rawRouteParam);
  const mapped = previousIds.get(decoded) || decoded;
  const fallbackId = mapped.replace(/^(species|catalog)-(\d+)[a-z]$/i, '$1-$2');

  // 末尾の m / f などを取り除く前に、接尾辞を含むIDそのものを探す。
  let insect = insects.find(({ id }) => id === mapped || id === decoded);
  if (!insect && fallbackId !== mapped) {
    insect = insects.find(({ id }) => id === fallbackId);
  }

  if (!insect) insect = findInsectByRouteName(insects, decoded, routeType);
  if (!insect && mapped !== decoded) {
    insect = findInsectByRouteName(insects, mapped, routeType);
  }

  if (!insect) {
    const slug = slugifyInsectName(decoded);
    insect = insects.find(({ alternativeNames }) =>
      (alternativeNames || '').split(/[、,，]/).some((alias) =>
        alias.trim() && slugifyInsectName(alias) === slug),
    );
  }

  if (!insect) {
    const { name } = splitJapaneseNameAliases(decoded);
    if (name && name !== decoded) insect = findInsectByRouteName(insects, name, routeType);
  }

  return { insect: insect || null, resolvedInsectId: insect?.id || fallbackId };
}
