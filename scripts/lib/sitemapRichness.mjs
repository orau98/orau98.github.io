// 詳細ページのデータが「豊富」かどうかを、一次データ（normalized_data の CSV）の件数で決める。
// サイトマップの changefreq（weekly/monthly）の判定にだけ使う。
import fs from 'fs';
import path from 'path';

// 見出しと空行を除いたデータ行。CSV は UTF-8 (BOM 有無どちらも対応)。
// 使う側は列をカンマで分けるだけの簡易な読み方をする（引用符は解釈しない）。
function readDataLines(csvPath) {
  let content = fs.readFileSync(csvPath, 'utf-8');
  // BOM 除去
  if (content.charCodeAt(0) === 0xfeff) content = content.slice(1);
  return content.split(/\r?\n/).slice(1).map((line) => line.trim()).filter(Boolean);
}

/**
 * hostplants.csv（record_id,insect_id,...）から
 * insect_id → 食草レコード数 のマップを返す。
 */
function buildHostplantCountMap(csvPath) {
  const map = new Map();
  if (!fs.existsSync(csvPath)) {
    console.warn(`[sitemap] hostplants.csv not found: ${csvPath}`);
    return map;
  }
  for (const line of readDataLines(csvPath)) {
    // 引用符内カンマは insect_id 列には存在しないため問題なし
    const insectId = line.split(',')[1];
    if (!insectId) continue;
    map.set(insectId, (map.get(insectId) || 0) + 1);
  }
  return map;
}

/**
 * general_notes.csv（record_id,insect_id,note_type,...）から
 * 「生態情報」ノートを持つ insect_id の Set を返す。
 */
function buildEcoNoteSet(csvPath) {
  const set = new Set();
  if (!fs.existsSync(csvPath)) {
    console.warn(`[sitemap] general_notes.csv not found: ${csvPath}`);
    return set;
  }
  for (const line of readDataLines(csvPath)) {
    const parts = line.split(',');
    if (parts.length < 3) continue;
    const insectId = parts[1];
    const noteType = parts[2];
    if (noteType && (noteType.includes('生態') || noteType.includes('生物'))) {
      set.add(insectId);
    }
  }
  return set;
}

/**
 * hostplants.csv（record_id,insect_id,plant_name,...）から
 * plant_name → 昆虫種数 のマップを返す。
 */
function buildPlantInsectCountMap(csvPath) {
  const map = new Map();
  if (!fs.existsSync(csvPath)) return map;
  for (const line of readDataLines(csvPath)) {
    const parts = line.split(',');
    if (parts.length < 3) continue;
    const plantName = parts[2].trim();
    if (!plantName) continue;
    if (!map.has(plantName)) map.set(plantName, new Set());
    const insectId = parts[1].trim();
    if (insectId) map.get(plantName).add(insectId);
  }
  // Set → count に変換
  const countMap = new Map();
  for (const [name, ids] of map) {
    countMap.set(name, ids.size);
  }
  return countMap;
}

export function createPageRichness(normalizedDataDir) {
  const hostplantCountMap = buildHostplantCountMap(
    path.join(normalizedDataDir, 'hostplants.csv'),
  );
  const ecoNoteSet = buildEcoNoteSet(
    path.join(normalizedDataDir, 'general_notes.csv'),
  );
  const plantInsectCountMap = buildPlantInsectCountMap(
    path.join(normalizedDataDir, 'hostplants.csv'),
  );

  /**
   * 昆虫メタページのデータが「豊富」（食草5件以上 または 生態情報あり）か。
   */
  function isRichInsectPage(insectId) {
    const hostCount = hostplantCountMap.get(insectId) || 0;
    return hostCount >= 5 || ecoNoteSet.has(insectId);
  }

  /**
   * 植物メタページのファイル名（"植物名.html" or "植物名(科名).html"）から
   * 植物名を取り出し、hostplants.csv の利用昆虫が5種以上なら「豊富」と判定する。
   */
  function isRichPlantPage(filename) {
    // ファイル名から ".html" を除いたものが植物名（科名付き or なし）
    const rawName = filename.replace(/\.html$/i, '');
    // hostplants.csv の plant_name は科名なしが多いので、
    // "植物名(科名)" → "植物名" も試みる
    const baseName = rawName.replace(/\([^)]*科\)$/, '').trim();
    const count =
      plantInsectCountMap.get(rawName) ||
      plantInsectCountMap.get(baseName) ||
      0;
    return count >= 5;
  }

  return {
    isRichInsectPage,
    isRichPlantPage,
    counts: {
      hostplantInsects: hostplantCountMap.size,
      ecoNoteInsects: ecoNoteSet.size,
      plants: plantInsectCountMap.size,
    },
  };
}
