// A display name alone is not evidence for every taxon sharing that name.
// Keep the ID-bound records, but disable name-only fallback on collisions.
export const buildInsectNameIndex = (insects = []) => {
  const uniqueIdByName = new Map();
  const nameById = new Map();
  for (const insect of insects) {
    if (!insect) continue;
    const name = (insect.name || insect.japaneseName || '').trim();
    const id = String(insect.id || name).trim();
    if (!name || !id) continue;
    if (!nameById.has(id)) nameById.set(id, name);
    if (!uniqueIdByName.has(name)) uniqueIdByName.set(name, id);
    else if (uniqueIdByName.get(name) !== id) uniqueIdByName.set(name, null);
  }
  return { uniqueIdByName, nameById };
};
