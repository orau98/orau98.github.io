import { buildPlantPath } from './siteTaxonomy.js';
import { normalizeLocale } from './locale.js';

// These established English SPA aliases resolve to existing canonical pages,
// but have no independently generated static route. Preserve the original
// record name/label; only use the existing English canonical destination.
const EN_RECORD_PLANT_ROUTES = new Map([
  ['コウゾ', 'ヒメコウゾ'],
  ['シラカバ', 'シラカンバ'],
]);

export function buildRecordPlantPath(name, locale) {
  const routeName = normalizeLocale(locale) === 'en'
    ? (EN_RECORD_PLANT_ROUTES.get(name) || name)
    : name;
  return buildPlantPath(routeName, locale);
}
