// 記録のうち、関係図の植物に数えるもの。種のページ（MothDetail.jsx）が図より先に読むので、
// 図の中だけで使う処理は foodWebRecords.js に置く。関係の種類と線の見た目は networkRelations.js
import { getPlantRecordRole } from './flowerVisitPlants.js';
import { isNonPlantResourceName } from './hostResource.js';

export function getFoodWebPlantRole(record, rawName = '') {
  if (isNonPlantResourceName(rawName)) return null;
  const role = getPlantRecordRole(record);
  return role === 'host' || role === 'flower' ? role : null;
}

const isNamedPlant = (value) => {
  const name = String(value || '').trim();
  return name !== '' && name !== '不明';
};

// 昆虫の関係図に描く植物（食草・訪花）が1つでもあるか。関係図が植物を集める条件（foodWebRecords.js の getInsectPlantItems）に合わせる。
// 1つも無い種では、自分の点だけの図になるため、関係図の欄を出さない（目次は表示中の欄だけを載せる）
export function hasFoodWebPlants(insect, flowerVisitPlants = {}) {
  if (!insect) return false;
  const records = insect.hostPlantsDetailed;
  const hosts = Array.isArray(insect.hostPlants) ? insect.hostPlants : String(insect.hostPlants || '').split(/[;；、，,]/);
  const hasOwnRecord = Array.isArray(records) && records.length > 0
    ? records.some((record) => {
        const name = record?.name || record?.plant || record?.displayName;
        return isNamedPlant(name) && getFoodWebPlantRole(record, name) !== null;
      })
    : hosts.some(isNamedPlant);
  if (hasOwnRecord) return true;
  const insectNames = [insect.name, insect.japaneseName].map((name) => String(name || '').trim()).filter(Boolean);
  return Object.entries(flowerVisitPlants || {}).some(([plant, visitors]) =>
    isNamedPlant(plant) && Array.isArray(visitors) && visitors.some((name) => insectNames.includes(String(name || '').trim())));
}
