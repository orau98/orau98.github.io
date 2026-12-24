import { buildPlantPath } from '../../src/utils/siteTaxonomy.js';

// Exact previously published plant meta entrances independent of a host relation.
// Only preserve routes while the underlying, independently sourced plant profile
// still confirms the same scientific identity.
export function retainedPlantMetaRoutes(plantDetails,hostPlantsMap) {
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
  // Keep the already-published English V. sepium metadata entrance if its
  // independent original-flora profile remains but the false host links are gone.
  if (reviewedViciaRoute2Identity(plantDetails) && hostPlantsMap
      && !(hostPlantsMap.イブキノエンドウ||[]).length) routes.push(
    ['en/meta/plant/vicia-sepium.html',buildPlantPath('イブキノエンドウ','en')],
  );
  return routes;
}

const retainedKanshoIdentity = plantDetails => {
  const crop=plantDetails?.['サツマイモ'];
  return crop?.scientificName==='Ipomoea batatas' && crop?.familyName==='ヒルガオ科'
    && crop.aliases?.includes('カンショ') && !plantDetails?.['カンショ'];
};
const reviewedViciaRoute2Identity = details => {
  const modern=details?.ヤハズエンドウ, historical=details?.イブキノエンドウ;
  return modern?.scientificName==='Vicia sativa subsp. nigra' && modern?.familyName==='マメ科'
    && modern.profile?.source==='日本の野生植物 第1巻'&&modern.profile?.printedPage==='481'&&modern.profile?.page==='241'
    && historical?.scientificName==='Vicia sepium'&&historical?.familyName==='マメ科'
    && historical.profile?.source==='日本の野生植物 第1巻'&&historical.profile?.printedPage==='481;482'&&historical.profile?.page==='241;242'
    && modern.aliases?.includes('カラスノエンドウ')&&!historical.aliases?.includes('カラスノエンドウ')
    && historical.ambiguousAliases?.includes('カラスノエンドウ')&&!details?.カラスノエンドウ;
};
export function retainedPlantCleanRoutes(plantDetails,locale) {
  const routes=[];
  if(locale==='ja' && retainedKanshoIdentity(plantDetails)) routes.push(['カンショ',buildPlantPath('サツマイモ','ja')]);
  // English modern vernacular entrance (no independent biological relation).
  if(locale==='en' && reviewedViciaRoute2Identity(plantDetails)) routes.push(['カラスノエンドウ',buildPlantPath('ヤハズエンドウ','en')]);
  return routes;
}

// Only the two exact modern Japanese vernacular entrances share relation and
// citation aggregation. The verified V. sepium profile remains independent.
export function reviewedViciaJaStaticNames(plantDetails,name) {
  return ['カラスノエンドウ','ヤハズエンドウ'].includes(name)&&reviewedViciaRoute2Identity(plantDetails)
    ? ['カラスノエンドウ','ヤハズエンドウ'] : [];
}
