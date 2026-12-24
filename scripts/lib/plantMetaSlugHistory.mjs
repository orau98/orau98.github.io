// These are already-published technical filenames, not taxonomic aliases.
// Kuwai's original cultivar rank is now restored without changing its old
// English metadata filename or the distinct omodaka profile's filename.
const retainedPlantMetaSlugs = new Map([
  ['クワイ', 'sagittaria-trifolia-2'],
]);
export const getRetainedPlantMetaSlug = canonicalName => retainedPlantMetaSlugs.get(canonicalName) || '';

// Former Japanese fallbacks predate the original scientific-identity
// completion. The normal scientific filename may now be emitted; keep
// these two published noindex technical entry points on the same clean page.
const previousPlantMetaSlugs = new Map([
  ['ハナハッカ', 'ハナハッカ'],
  ['オヤブジラミ', 'オヤブジラミ'],
]);
export const getPreviousPlantMetaSlug = canonicalName => previousPlantMetaSlugs.get(canonicalName) || '';
