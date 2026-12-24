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
  // Independent profile identity survives the disproved last insect association.
  for (const [name, scientificName, familyName, slug] of [
    ['ミサオノキ','Aidia henryi','アカネ科','aidia-henryi'],
    ['コメススキ','Avenella flexuosa','イネ科','avenella-flexuosa'],
  ]) {
    const plant = plantDetails?.[name];
    if (plant?.scientificName === scientificName && plant?.familyName === familyName && plant.profile) routes.push(
      [`meta/plant/${name}.html`,buildPlantPath(name,'ja')],
      [`meta/plant/${name}(${familyName}).html`,buildPlantPath(name,'ja')],
      [`en/meta/plant/${slug}.html`,buildPlantPath(name,'en')],
    );
  }
  // カンショ is independently established as Ipomoea batatas (農研機構).
  // https://www.naro.go.jp/collab/breed/0100/0102/index.html
  // No host evidence is inferred from the obsolete source-specific association.
  if (retainedKanshoIdentity(plantDetails)) routes.push(
    ['meta/plant/カンショ.html',buildPlantPath('サツマイモ','ja')],
    ['meta/plant/カンショ(ヒルガオ科).html',buildPlantPath('サツマイモ','ja')],
  );
  return routes;
}

const retainedKanshoIdentity = plantDetails => {
  const crop=plantDetails?.['サツマイモ'];
  return crop?.scientificName==='Ipomoea batatas' && crop?.familyName==='ヒルガオ科'
    && crop.aliases?.includes('カンショ') && !plantDetails?.['カンショ'];
};
export function retainedPlantCleanRoutes(plantDetails,locale) {
  return locale==='ja' && retainedKanshoIdentity(plantDetails)
    ? [['カンショ',buildPlantPath('サツマイモ','ja')]] : [];
}
