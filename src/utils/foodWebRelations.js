import { getPlantRecordRole } from './flowerVisitPlants.js';
import { isNonPlantResourceName } from './hostResource.js';

export function getFoodWebPlantRole(record, rawName = '') {
  if (isNonPlantResourceName(rawName)) return null;
  const role = getPlantRecordRole(record);
  return role === 'host' || role === 'flower' ? role : null;
}
