// 元データの行を、種ページと植物ページで使う昆虫の記録にまとめる。
import {
  isCollectionPlantRecord,
  isNamedDeadLeafRecord,
  isPlantHostRecord,
} from '../../../../src/utils/hostResource.js';
import { normalizeHostRecord } from '../../../../src/utils/hostRecord.js';
import { getExactSourceNonfeedingOwner, getUniqueSourceNonfeedingRecordIds } from '../../../../src/utils/sourceNonfeedingEvidence.js';
import { getInsectSeasonText, isEmergenceNote } from '../../../../src/utils/insectDetailNotes.js';
import { insectHeadingName } from '../../../../src/utils/insectScientificName.js';
import { getPublicHostPlantSectionNote } from '../../../../src/utils/publicHostPlantNotes.js';
import { classifyInsectType } from '../../../../src/utils/siteTaxonomy.js';
import { isValidPlantName } from '../../dataLiteBuilders.mjs';
import { combineInsectAlternativeNames, getUsableJapaneseName } from './insectNames.mjs';
import {
  extractPlantFamilySuffix,
  normalizePlantFamilyLabel,
  normalizePlantName,
  plantPageKey,
} from './plantNames.mjs';

function groupHostRecords(hostplantsData, exactNonfeedingOwner) {
  const recordsByInsectId = new Map();
  const uniqueNonfeedingIds = getUniqueSourceNonfeedingRecordIds(hostplantsData);
  hostplantsData.forEach(row => {
    const insectId = row.insect_id;
    const plantName = row.plant_name;
    const plantFamily = normalizePlantFamilyLabel(row.plant_family || '');

    if (insectId && plantName) {
      if (!recordsByInsectId.has(insectId)) {
        recordsByInsectId.set(insectId, []);
      }

      // 植物名に科名を付加（必要に応じて）
      let displayPlantName = plantName;
      if (plantFamily && !plantName.includes('(') && !plantName.includes('（')) {
        displayPlantName = `${plantName}(${plantFamily})`;
      }

      recordsByInsectId.get(insectId).push({
        ...normalizeHostRecord(row,
          uniqueNonfeedingIds.has(row.record_id) ? exactNonfeedingOwner : undefined),
        displayName: displayPlantName,
        family: plantFamily,
      });
    }
  });
  return recordsByInsectId;
}

function groupGeneralNotes(generalNotesData) {
  const notesByInsectId = new Map();
  generalNotesData.forEach(row => {
    const insectId = row.insect_id;
    const noteType = row.note_type;
    const content = row.content;
    const reference = row.reference || '';
    const page = row.page || '';
    const year = row.year || '';

    if (insectId && content) {
      if (!notesByInsectId.has(insectId)) {
        notesByInsectId.set(insectId, []);
      }
      notesByInsectId.get(insectId).push({
        type: noteType,
        content,
        reference,
        page,
        year
      });
    }
  });
  return notesByInsectId;
}

// 和名や学名が同じ別レコードに出現時期を流用しない。
function collectEmergenceNotes(generalNotesData) {
  const emergenceByInsectId = new Map();
  generalNotesData.forEach(row => {
    const insectId = (row.insect_id || '').trim();
    const noteType = (row.note_type || '').trim();
    const content = (row.content || '').trim();
    if (!insectId || !content || content === '不明') return;
    if (isEmergenceNote(noteType, content)) emergenceByInsectId.set(insectId, content);
  });
  return emergenceByInsectId;
}

// ページの見出しに使う名前。ページを作らない行では '' を返す
function getPageDisplayName(row) {
  // Skip malformed IDs like "species-" (missing suffix)
  if (!row.insect_id || /^species-$/.test(row.insect_id)) return '';
  const scientificName = (row.scientific_name || '').trim();
  const displayName = insectHeadingName(getUsableJapaneseName(row.japanese_name) || scientificName, scientificName);
  // プレースホルダーや無効な昆虫名を除外
  return ['和名', '種名', '不明'].includes(displayName) || displayName.trim().length < 2 ? '' : displayName;
}

function toScientificFilename(scientificName) {
  // Extract binomial name (genus + species) from scientific name for filename
  const binomialMatch = scientificName.match(/^([A-Z][a-z]+)\s+([a-z]+)/);
  const binomialName = binomialMatch ? `${binomialMatch[1]} ${binomialMatch[2]}` : scientificName;
  return binomialName.replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_(),]/g, '');
}

/**
 * insects: ページを作る全種（元データの行の順）
 * hostPlantsMap: 植物ページのキー → その植物を利用する昆虫
 * plantFamilyByKey: 植物ページのキー → 科名。本文の属性表示と科別の一覧に使う
 */
export function buildInsectRecords({ insectsData, hostplantsData, generalNotesData }) {
  const hostRecordsByInsectId = groupHostRecords(hostplantsData, getExactSourceNonfeedingOwner(insectsData));
  const generalNotesByInsectId = groupGeneralNotes(generalNotesData);
  const emergenceByInsectId = collectEmergenceNotes(generalNotesData);
  const insects = [];
  const hostPlantsMap = new Map();
  const plantFamilyByKey = new Map();

  insectsData.forEach((row) => {
    const displayName = getPageDisplayName(row);
    if (!displayName) return;

    const insectId = row.insect_id;
    const scientificName = (row.scientific_name || '').trim();
    const family = row.family_jp || row.family || '';
    const notes = getPublicHostPlantSectionNote(row.notes || '');
    const hostRecords = hostRecordsByInsectId.get(insectId) || [];
    const insect = {
      id: insectId,
      name: displayName,
      japaneseName: displayName,
      scientificName,
      hostPlants: hostRecords
        .filter((record) => isPlantHostRecord(record) && !isCollectionPlantRecord(record))
        .map((record) => record.displayName).join('; ') || '不明',
      hostPlantsDetailed: hostRecords,
      generalNotes: generalNotesByInsectId.get(insectId) || [],
      remarks: notes,
      alternativeNames: combineInsectAlternativeNames(row),
      synonyms: row.synonyms || '',
      emergenceTime: emergenceByInsectId.get(insectId) || null,
      scientificFilename: toScientificFilename(scientificName),
      family,
      familyJapanese: family,
      type: classifyInsectType(row),
    };
    insect.emergenceTime = getInsectSeasonText({ ...insect, notes });
    insects.push(insect);

    // キーは科名を除いた基底名に統一し、同名植物（例「サクラ」と「サクラ(バラ科)」）を
    // 1つの正規ページに統合する。科名は plantFamilyByKey に退避し本文属性として表示する。
    hostRecords.forEach(hostPlant => {
      if (!isPlantHostRecord(hostPlant) && !isNamedDeadLeafRecord(hostPlant)) return;
      const key = plantPageKey(hostPlant.displayName);
      if (isValidPlantName(key)) {
        if (!hostPlantsMap.has(key)) {
          hostPlantsMap.set(key, []);
        }
        hostPlantsMap.get(key).push(insect);
        const fam = normalizePlantFamilyLabel(hostPlant.family || '') || extractPlantFamilySuffix(normalizePlantName(hostPlant.displayName));
        if (fam && !plantFamilyByKey.has(key)) plantFamilyByKey.set(key, fam);
      }
    });
  });
  return { insects, hostPlantsMap, plantFamilyByKey };
}

// 2種以上が使っている和名
export function findSharedJapaneseNames(insects) {
  const counts = new Map();
  insects.forEach((insect) => {
    const name = String(insect.japaneseName || '').trim();
    if (name) counts.set(name, (counts.get(name) || 0) + 1);
  });
  return new Set(
    [...counts].filter(([, count]) => count > 1).map(([name]) => name),
  );
}
