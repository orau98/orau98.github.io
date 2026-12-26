import { getPrimaryEnglishName } from "./englishNaming.js";
import { normalizeFlowerVisitPlant } from "./flowerVisitPlants.js";
import { isPlantHostRecord } from "./hostResource.js";

// 一覧画面（昆虫／植物タブ）が、読み込んだデータから組み立てる表示用のデータ。

/**
 * 「成虫」の「花」の記録がある植物と、その昆虫名。
 * flowerVisitPlants.js の訪花の規則とは別物なので、置き換えないこと（植物一覧の件数や表示が変わる）。
 * こちらは2つの欄がちょうど「成虫」「花」の記録だけを拾い、訪花の明示（isFlowerVisit）や
 * 採集・花の食害の区別は見ない。
 */
export const buildAdultFlowerRecordMap = (insects) => {
  const map = {};
  insects.forEach((insect) => {
    const insectName = (insect?.name || insect?.japaneseName || "").trim();
    if (!insectName) return;
    const records = insect?.hostPlantsDetailed;
    if (!Array.isArray(records) || records.length === 0) return;
    records.forEach((record) => {
      if (!isPlantHostRecord(record)) return;
      const lifeStage = (record?.lifeStage || "").trim();
      const plantPart = (record?.plantPart || "").trim();
      if (lifeStage !== "成虫" || plantPart !== "花") return;
      const rawPlant = record?.name || record?.displayName || record?.plant || "";
      const plantName = normalizeFlowerVisitPlant(String(rawPlant || "").trim());
      if (!plantName || plantName === "不明") return;
      if (!map[plantName]) map[plantName] = [];
      if (!map[plantName].includes(insectName)) {
        map[plantName].push(insectName);
      }
    });
  });
  return map;
};

/** 配布データの訪花植物（indexedPlants）に、昆虫の記録から拾った分（recordedPlants）を足す */
export const mergeFlowerVisitPlants = (indexedPlants, recordedPlants) => {
  const merged = { ...(indexedPlants || {}) };
  Object.entries(recordedPlants || {}).forEach(([plant, insects]) => {
    if (!plant) return;
    const existing = Array.isArray(merged[plant]) ? new Set(merged[plant]) : new Set();
    if (Array.isArray(insects)) {
      insects.forEach((name) => {
        if (name) existing.add(name);
      });
    }
    merged[plant] = Array.from(existing);
  });
  return merged;
};

/** 英語ページで昆虫名の代わりに出す名前（和名 → 学名。学名がなければ和名のまま） */
export const buildInsectDisplayNameMap = (insects) => {
  const map = new Map();
  insects.forEach((insect) => {
    const japaneseName = String(insect?.name || "").trim();
    if (!japaneseName) return;
    map.set(
      japaneseName,
      getPrimaryEnglishName({
        scientificName: insect?.scientificName,
        japaneseName,
        fallback: japaneseName,
      }),
    );
  });
  return map;
};

/** 構造化データに載せる代表の植物。関連する昆虫が多い順に10件 */
export const pickFeaturedPlants = ({
  hostPlants,
  flowerVisitPlants,
  deadLeafPlants,
  plantInsectStats,
}) => {
  const merged = new Map();
  Object.entries(hostPlants || {}).forEach(([name, relatedInsects]) => {
    if (!name) return;
    const count =
      plantInsectStats?.countsByPlant?.[name] ??
      (Array.isArray(relatedInsects) ? relatedInsects.length : 0);
    merged.set(name, count);
  });
  [...Object.entries(flowerVisitPlants || {}), ...Object.entries(deadLeafPlants)].forEach(([name, relatedInsects]) => {
    if (!name) return;
    const fallbackCount = Array.isArray(relatedInsects) ? relatedInsects.length : 0;
    const count = plantInsectStats?.countsByPlant?.[name] ?? fallbackCount;
    merged.set(name, Math.max(merged.get(name) || 0, count));
  });
  return Array.from(merged.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => {
      if (b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name, "ja");
    })
    .slice(0, 10);
};
