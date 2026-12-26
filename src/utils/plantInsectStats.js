import { isNamedDeadLeafRecord, isPlantHostRecord } from "./hostResource.js";
import { buildInsectNameIndex } from "./insectNameIndex.js";
import { toAliasList } from "./plantListMerge.js";
import { normalizePlantKey } from "./plantNameUtils.js";

/**
 * 植物ごとの「関連する昆虫」の種数と名前の一覧（植物カードの「○種」など）。
 * - 別名や科名つきの表記に付いた記録は、正規名の植物に合算する
 * - 食草・訪花・枯れ葉・採集のどの記録に出ていても、同じ昆虫は1種と数える
 * - 昆虫名しかない記録は、同じ名前の種が複数あるときは数えない（どの種の記録か決められないため）
 */
export const buildPlantInsectStats = (
  insects = [],
  plantDetails = {},
  hostPlantsMap = {},
  flowerVisitPlantsMap = {},
  deadLeafPlants = {},
) => {
  if (!Array.isArray(insects) || insects.length === 0) {
    return { countsByPlant: {}, namesByPlant: {} };
  }
  const { uniqueIdByName, nameById: insectIdToName } = buildInsectNameIndex(insects);

  const idsByNormalizedPlant = new Map();
  const addIdsToPlant = (rawPlant, ids = []) => {
    const raw = String(rawPlant || "").trim();
    if (!raw || raw === "不明") return;
    const cleaned = raw.replace(/[(（][^)）]*[)）]/g, "").trim();
    const normalizedRaw = normalizePlantKey(raw);
    const normalizedClean = normalizePlantKey(cleaned);
    const normalizedPlants = [normalizedRaw, normalizedClean].filter(
      (name) => name && name !== "不明",
    );
    normalizedPlants.forEach((plantName) => {
      if (!idsByNormalizedPlant.has(plantName)) {
        idsByNormalizedPlant.set(plantName, new Set());
      }
      const set = idsByNormalizedPlant.get(plantName);
      ids.forEach((id) => {
        if (id) set.add(id);
      });
    });
  };
  const addPlantByInsectName = (plantName, insectName) => {
    const id = uniqueIdByName.get(String(insectName || "").trim());
    if (id) addIdsToPlant(plantName, [id]);
  };
  const addPlantByInsectId = (plantName, insectId) => {
    if (!insectId) return;
    addIdsToPlant(plantName, [insectId]);
  };

  for (const map of [hostPlantsMap, flowerVisitPlantsMap, deadLeafPlants]) {
    for (const [plantName, insectNames] of Object.entries(map || {})) {
      if (Array.isArray(insectNames)) {
        insectNames.forEach((name) => addPlantByInsectName(plantName, name));
      }
    }
  }

  for (const [plantName, detail] of Object.entries(plantDetails || {})) {
    if (Array.isArray(detail?.collectionInsects)) {
      detail.collectionInsects.forEach((name) => addPlantByInsectName(plantName, name));
    }
  }

  insects.forEach((insect) => {
    if (!insect) return;
    const insectId = String(
      insect.id || insect.name || insect.japaneseName || "",
    ).trim();
    if (!insectId) return;
    const records = insect.hostPlantsDetailed;
    if (Array.isArray(records) && records.length > 0) {
      records.forEach((record) => {
        if (!isPlantHostRecord(record) && !isNamedDeadLeafRecord(record)) return;
        const plantName =
          record?.name || record?.displayName || record?.plant || "";
        addPlantByInsectId(plantName, insectId);
      });
      return;
    }
    const hostPlantsRaw = insect.hostPlants;
    if (Array.isArray(hostPlantsRaw)) {
      hostPlantsRaw.forEach((plant) =>
        addPlantByInsectId(plant, insectId),
      );
      return;
    }
    if (typeof hostPlantsRaw === "string") {
      hostPlantsRaw
        .split(/[;；、，,]/)
        .forEach((plant) => addPlantByInsectId(plant, insectId));
      return;
    }
    if (hostPlantsRaw) {
      addPlantByInsectId(String(hostPlantsRaw), insectId);
    }
  });

  const candidatePlants = new Set([
    ...Object.keys(plantDetails || {}),
    ...Object.keys(hostPlantsMap || {}),
    ...Object.keys(flowerVisitPlantsMap || {}),
    ...Object.keys(deadLeafPlants || {}),
  ]);

  const countsByPlant = {};
  const namesByPlantObj = {};
  candidatePlants.forEach((plantName) => {
    const canonical = String(plantName || "").trim();
    if (!canonical || canonical === "不明") return;
    const detail = plantDetails?.[canonical] || {};
    const aliases = toAliasList(detail.aliases || detail.aliasNames);
    const targetNames = [canonical, ...aliases].filter(Boolean);
    const relatedIds = new Set();
    targetNames.forEach((targetName) => {
      const normalized = normalizePlantKey(targetName);
      if (!normalized || normalized === "不明") return;
      const ids = idsByNormalizedPlant.get(normalized);
      if (!ids) return;
      ids.forEach((id) => relatedIds.add(id));
    });
    countsByPlant[canonical] = relatedIds.size;
    if (relatedIds.size === 0) {
      namesByPlantObj[canonical] = [];
      return;
    }
    const relatedNames = new Set();
    relatedIds.forEach((id) => {
      const name = insectIdToName.get(id);
      if (name) relatedNames.add(name);
    });
    namesByPlantObj[canonical] = Array.from(relatedNames).sort((a, b) =>
      a.localeCompare(b, "ja"),
    );
  });
  return { countsByPlant, namesByPlant: namesByPlantObj };
};
