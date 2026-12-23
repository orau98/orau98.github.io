// These are already-published technical filenames, not taxonomic aliases.
// Kuwai's original cultivar rank is now restored without changing its old
// English metadata filename or the distinct omodaka profile's filename.
const retainedPlantMetaSlugs = new Map([
  ['クワイ', 'sagittaria-trifolia-2'],
]);
export const getRetainedPlantMetaSlug = canonicalName => retainedPlantMetaSlugs.get(canonicalName) || '';
