import { buildPlantPath } from '../../src/utils/siteTaxonomy.js';

// Exact previously published plant meta entrances independent of a host relation.
// Only preserve routes while the underlying, independently sourced plant profile
// still confirms the same scientific identity.
export function retainedPlantMetaRoutes(plantDetails) {
  const plant = plantDetails?.['カワラサイコ'];
  if (plant?.scientificName !== 'Potentilla chinensis' || plant?.familyName !== 'バラ科' || !plant.profile) return [];
  return [
    ['meta/plant/カワラサイコ.html', buildPlantPath('カワラサイコ', 'ja')],
    ['meta/plant/カワラサイコ(バラ科).html', buildPlantPath('カワラサイコ', 'ja')],
    ['en/meta/plant/potentilla-chinensis.html', buildPlantPath('カワラサイコ', 'en')],
  ];
}
