// A generated complete detail carries explicit host arrays, even when empty.
// Do not retrieve the entire legacy CSV to rediscover a confirmed empty list.
export const shouldFetchLegacyHostPlants = (insect) => {
  if (!insect) return false;
  const hasHostPlants =
    (Array.isArray(insect.hostPlantsDetailed) && insect.hostPlantsDetailed.length > 0) ||
    (Array.isArray(insect.hostPlants) && insect.hostPlants.length > 0);
  if (hasHostPlants) return false;
  return !(
    insect._detail === true &&
    Array.isArray(insect.hostPlantsDetailed) &&
    Array.isArray(insect.hostPlants)
  );
};
