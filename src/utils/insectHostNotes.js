import { extractEmergenceTime } from './emergenceTimeUtils.js';
import { getPublicHostPlantSectionNote } from './publicHostPlantNotes.js';

const PLANT_PARTS = ['花', '実', '果実', '葉', '茎', '根', '枝', '樹皮', '蕾', '若葉'];

const isDuplicateFlowerNote = (id, note) =>
  id === 'catalog-2604' && /の花|など花/.test(note);

function isSeasonFragment(text) {
  return /^[0-9０-９]+[〜～~－-]\s*$/.test(text) ||
    /^[A-Za-z]\.?\s*(?:翌年|[0-9０-９]+月|羽化|出現|発生)/.test(text) ||
    /^(?:し、?|、|，|,)?(?:翌年|[0-9０-９]+月|[0-9０-９]+[〜～~－-]|羽化|出現|発生)/.test(text) ||
    (/(?:羽化|出現|発生|翌年[0-9０-９]+月頃まで)/.test(text) && !/(?:寄主|食草|植物|葉|花|飼育)/.test(text));
}

// 旧形式の食草欄に埋め込まれた部位を、備考の件数にかかわらず一度だけ集める。
function recordedParts(hostPlants) {
  const parts = new Set(PLANT_PARTS);
  if (Array.isArray(hostPlants)) {
    for (const plant of hostPlants) {
      const suffix = plant.match(/（([^）]+)）$/);
      if (suffix) suffix[1].split('・').forEach((part) => parts.add(part.trim()));
    }
  }
  return [...parts];
}

// 詳細記録があるときは食草欄に表示済みのため、旧形式の備考を重ねない。
export function getLegacyHostNotes(insect, fallbackHostPlants) {
  const { id, hostPlants, hostPlantsDetailed, hostPlantDetails, hostPlantNotes } = insect;
  if (!hostPlantNotes?.length) return [];
  if ([hostPlantsDetailed, hostPlantDetails, fallbackHostPlants].some((rows) =>
    Array.isArray(rows) && rows.length)) return [];

  const parts = recordedParts(hostPlants);
  return hostPlantNotes.filter((note) => {
    if (!note || isSeasonFragment(note.trim()) || isDuplicateFlowerNote(id, note)) return false;
    if (!parts.some((part) => note.includes(part))) return true;
    // 部位だけの備考は省き、複数項目の中に生態や分布などがあれば残す。
    if (!/[、；;]/.test(note) && PLANT_PARTS.some((part) => note.includes(part))) return false;
    return /生態|習性|時期|条件|環境|地域|分布/.test(note);
  });
}

export function getRemainingHostNote({ id, notes }) {
  if (!notes) return '';
  const { notes: remaining } = extractEmergenceTime(notes);
  return isDuplicateFlowerNote(id, remaining) ? '' : getPublicHostPlantSectionNote(remaining).trim();
}
