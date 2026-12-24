import { buildPlantPath } from '../../src/utils/siteTaxonomy.js';

// Exact previously published plant meta entrances independent of a host relation.
// Only preserve routes while the underlying, independently sourced plant profile
// still confirms the same scientific identity.
export function retainedPlantMetaRoutes(plantDetails) {
  const plant = plantDetails?.['カワラサイコ'];
  const routes = [];
  if (plant?.scientificName === 'Potentilla chinensis' && plant?.familyName === 'バラ科' && plant.profile) routes.push(
    ['meta/plant/カワラサイコ.html', buildPlantPath('カワラサイコ', 'ja')],
    ['meta/plant/カワラサイコ(バラ科).html', buildPlantPath('カワラサイコ', 'ja')],
    ['en/meta/plant/potentilla-chinensis.html', buildPlantPath('カワラサイコ', 'en')],
  );
  // The former butterfly relation belonged to another Carex variety. The
  // independent nominate-variety profile must still open from its old meta URLs.
  const carex = plantDetails?.['イワスゲ'];
  if (carex?.scientificName === 'Carex stenantha var. stenantha' && carex?.familyName === 'カヤツリグサ科' && carex.profile) routes.push(
    ['meta/plant/イワスゲ.html', buildPlantPath('イワスゲ', 'ja')],
    ['meta/plant/イワスゲ(カヤツリグサ科).html', buildPlantPath('イワスゲ', 'ja')],
    ['en/meta/plant/carex-stenantha-var-stenantha.html', buildPlantPath('イワスゲ', 'en')],
  );
  return routes;
}
