// Exact source-specific scope, not a general dead wood or substrate rule.
// Standard Moths III, p.214: larva lives under bark of fungus-invaded dead wood;
// named trees are substrate examples, not demonstrated ingestion.
// These vectors are deliberately literal until the source is reassessed.
export const SOURCE_NONFEEDING_MARKER = 'stdIII-p214-deadwood-substrate';

const owner = Object.freeze({
  "insect_id": "species-0910",
  "family": "Oecophoridae",
  "family_jp": "マルハキバガ科",
  "subfamily": "Oecophorinae",
  "subfamily_jp": "マルハキバガ亜科",
  "tribe": "",
  "tribe_jp": "",
  "genus": "Schiffermuelleria",
  "subgenus": "",
  "species": "zelleri",
  "subspecies": "",
  "author": "(Christoph)",
  "year": "1882",
  "japanese_name": "カノコマルハキバガ",
  "old_japanese_name": "",
  "alternative_name": "",
  "other_names": "",
  "scientific_name": "Schiffermuelleria zelleri (Christoph, 1882)",
  "synonyms": "",
  "changes_since_standard": "",
  "notes": ""
});
const sourceRows = new Map([
  [
    "hostplant-901814",
    {
      "record_id": "hostplant-901814",
      "insect_id": "species-0910",
      "plant_name": "コナラ",
      "plant_family": "ブナ科",
      "observation_type": "文献",
      "plant_part": "樹皮下",
      "life_stage": "幼虫",
      "reference": "日本産蛾類標準図鑑3",
      "notes": "菌類に侵された枯れ木や朽ち木の樹皮下に幼虫が孔をあける（標準図鑑Ⅲ p.214）"
    }
  ],
  [
    "hostplant-901815",
    {
      "record_id": "hostplant-901815",
      "insect_id": "species-0910",
      "plant_name": "スダジイ",
      "plant_family": "ブナ科",
      "observation_type": "文献",
      "plant_part": "樹皮下",
      "life_stage": "幼虫",
      "reference": "日本産蛾類標準図鑑3",
      "notes": "菌類に侵された枯れ木や朽ち木の樹皮下に幼虫が孔をあける（標準図鑑Ⅲ p.214）"
    }
  ],
  [
    "hostplant-901816",
    {
      "record_id": "hostplant-901816",
      "insect_id": "species-0910",
      "plant_name": "ヤマザクラ",
      "plant_family": "バラ科",
      "observation_type": "文献",
      "plant_part": "樹皮下",
      "life_stage": "幼虫",
      "reference": "日本産蛾類標準図鑑3",
      "notes": "菌類に侵された枯れ木や朽ち木の樹皮下に幼虫が孔をあける（標準図鑑Ⅲ p.214）"
    }
  ],
  [
    "hostplant-000461",
    {
      "record_id": "hostplant-000461",
      "insect_id": "species-0910",
      "plant_name": "菌類に侵された枯れ木",
      "plant_family": "",
      "observation_type": "文献",
      "plant_part": "樹皮下",
      "life_stage": "幼虫",
      "reference": "日本産蛾類標準図鑑3",
      "notes": "幼虫が孔をあけて糸を張る / 植物の種名ではなく利用資源（標準図鑑Ⅲ p.214）"
    }
  ],
  [
    "hostplant-000462",
    {
      "record_id": "hostplant-000462",
      "insect_id": "species-0910",
      "plant_name": "朽ち木",
      "plant_family": "",
      "observation_type": "文献",
      "plant_part": "樹皮下",
      "life_stage": "幼虫",
      "reference": "日本産蛾類標準図鑑3",
      "notes": "幼虫が孔をあけて糸を張る / 植物の種名ではなく利用資源（標準図鑑Ⅲ p.214）"
    }
  ]
]);
const namedRecordIds = new Set(["hostplant-901814","hostplant-901815","hostplant-901816"]);

const exactRecord = (actual, expected) => Boolean(
  actual && expected &&
  Object.keys(actual).length === Object.keys(expected).length &&
  Object.keys(expected).every(field => Object.hasOwn(actual, field) && actual[field] === expected[field])
);

// Count the parser's trimmed owner identity but compare every original field
// without trimming/defaulting. Duplicate or missing owners must fail closed.
export function getExactSourceNonfeedingOwner(insectsData = []) {
  const owners = insectsData.filter(row => String(row?.insect_id || '').trim() === owner.insect_id);
  return owners.length === 1 && exactRecord(owners[0], owner) ? owners[0] : undefined;
}

// The full input can contain a duplicate ID with one exact row and another
// altered row, which the downstream grouping could otherwise silently merge.
// Count only this fixture's five IDs before any filtering or normalization.
// Match the parser's trimmed recordId for collision detection, but the
// later literal row comparison still rejects padded or altered raw fields.
export function getUniqueSourceNonfeedingRecordIds(hostplantsData = []) {
  const counts = new Map();
  for (const row of hostplantsData) {
    const id = String(row?.record_id || '').trim();
    if (sourceRows.has(id)) counts.set(id, (counts.get(id) || 0) + 1);
  }
  return new Set([...counts].filter(([, count]) => count === 1).map(([id]) => id));
}

// Require the nine raw CSV fields and complete original owner vector. The
// marker is derived solely in normalization, never from names or note text.
export function getSourceNonfeedingEvidence(row, rawOwner) {
  if (!exactRecord(rawOwner, owner) || !exactRecord(row, sourceRows.get(row?.record_id))) return {};
  return {
    sourceNonfeedingEvidence: SOURCE_NONFEEDING_MARKER,
    ...(namedRecordIds.has(row.record_id) ? { namedSubstrateEvidence: true } : {}),
  };
}

export const isSourceNonfeedingEvidence = (record) =>
  record?.sourceNonfeedingEvidence === SOURCE_NONFEEDING_MARKER && sourceRows.has(record?.recordId);

export const isNamedSubstrateEvidence = (record) =>
  isSourceNonfeedingEvidence(record) && record.namedSubstrateEvidence === true && namedRecordIds.has(record.recordId);
