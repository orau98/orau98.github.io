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

// simple CSV split (publicは安全に整形済み)
const splitCsvLine = (line) => {
  const cols = [];
  let buf = '', q = false;
  for (let j = 0; j < line.length; j++) {
    const ch = line[j];
    if (q) {
      if (ch === '"') {
        if (line[j + 1] === '"') { buf += '"'; j++; }
        else { q = false; }
      } else { buf += ch; }
    } else {
      if (ch === '"') q = true;
      else if (ch === ',') { cols.push(buf); buf = ''; }
      else { buf += ch; }
    }
  }
  cols.push(buf);
  return cols;
};

/** hostplants.csv の本文から、1種分の食草記録を取り出す。必要な列がなければ null（記録が無いだけなら空の配列） */
export const parseLegacyHostPlantsCsv = (text, insectId) => {
  const lines = text.replace(/\r\n?|\n/g, '\n').split('\n');
  if (lines.length < 2) return null;
  const header = lines[0].split(',').map(h => h.trim());
  const iInsect = header.indexOf('insect_id');
  const iPlant = header.indexOf('plant_name');
  const iFamily = header.indexOf('plant_family');
  const iObs = header.indexOf('observation_type');
  const iPart = header.indexOf('plant_part');
  const iStage = header.indexOf('life_stage');
  const iRef = header.indexOf('reference');
  const iNotes = header.indexOf('notes');
  if (iInsect < 0 || iPlant < 0) return null;
  const out = [];
  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line || !line.trim()) continue;
    const cols = splitCsvLine(line);
    const insect = (cols[iInsect] || '').trim();
    if (insect !== insectId) continue;
    const plant = (cols[iPlant] || '').trim();
    if (!plant || plant === '不明' || /^(\d{3,4})$/.test(plant)) continue;
    out.push({
      name: plant,
      family: (cols[iFamily] || '').trim(),
      displayName: (cols[iFamily] || '').trim() ? `${plant}（${(cols[iFamily] || '').trim()}）` : plant,
      observationType: (cols[iObs] || '').trim(),
      plantPart: (cols[iPart] || '').trim() || '',
      lifeStage: (cols[iStage] || '').trim() || '',
      reference: (cols[iRef] || '').trim() || '',
      notes: (cols[iNotes] || '').trim() || '',
      isDetailed: true
    });
  }
  return out;
};
