import { getInsectIdByPreviousRouteName, getReservedInsectRouteOwner, splitInsectScientificName } from './insectScientificName.js';
import { getCurrentLocale } from './locale.js';
import { getLocalizedInsectRouteBase } from './siteTaxonomy.js';
import { decodeRouteParam } from './urlEncoding.js';

export const slugifyInsectName = (name = '') => {
  if (!name) return '';
  const normalizedName = String(name).trim();
  // A percent-encoded slash can still be decoded as a path separator by the
  // origin server. Use the stable insect id for malformed/source aliases that
  // contain URL path delimiters instead of creating an unreachable route.
  if (!normalizedName || /[/\\?#%]/.test(normalizedName)) return '';
  return encodeURIComponent(normalizedName);
};

// The canonical slug can include the authority when the species has no Japanese name.
export function findInsectByRouteName(insects, decodedName, type) {
  const key = String(decodedName || '').trim().normalize('NFC');
  if (!key) return null;
  const matches = (value) => typeof value === 'string' && value.trim().normalize('NFC') === key;
  const inSection = (insect) => !type || !insect.type || insect.type === type;
  const reservedId = getReservedInsectRouteOwner(type,key);
  if (reservedId) return insects.find(insect => inSection(insect) && insect.id === reservedId) || null;
  const byName = insects.find((insect) => inSection(insect) && matches(insect.routeName)) ||
    insects.find((insect) => inSection(insect) && matches(insect.name));
  if (byName) return byName;
  const previousId = getInsectIdByPreviousRouteName(key);
  if (previousId) return insects.find((insect) => inSection(insect) && insect.id === previousId) || null;
  if (!/^[A-Z][a-z-]+ /.test(key)) return null;
  // Older profiles used a scientific name without the author as their public URL.
  return insects.find((insect) => inSection(insect) &&
    (matches(insect.scientificName) || matches(splitInsectScientificName(insect.scientificName).name))) || null;
}

export const isLikelyInsectId = (value = '') =>
  /^(species|catalog|moth|butterfly|butterfly-csv|beetle|longhornbeetle|barkbeetle|leafbeetle|aphid)[-_]?[a-z]*\d+[a-z]*$/i
    .test(String(value));

export const buildInsectPath = (insect, locale = getCurrentLocale()) => {
  if (!insect) {
    return locale === 'en' ? '/en/moth/unknown/' : '/moth/unknown/';
  }
  const base = getLocalizedInsectRouteBase(insect.type, 'moth', locale);
  const slug = slugifyInsectName(insect.routeName || insect.name) || insect.id;
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  // GitHub Pages redirects directory URLs without a final slash. Its raw
  // Japanese Location header can be interpreted as Latin-1 by Chrome, turning
  // アオアツバ into ã¢ãª.... Emit the final form and bypass that redirect.
  return `${normalizedBase}${slug}/`;
};

export const decodeSlug = (slug = '') => decodeRouteParam(slug);
