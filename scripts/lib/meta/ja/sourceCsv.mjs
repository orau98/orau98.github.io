// 元データCSVの場所と読み込み。normalized_data/ を正とし、public/ の同期コピーは代替としてだけ使う。
import fs from 'fs';
import path from 'path';
import Papa from 'papaparse';
import { projectInsectNotes } from '../../../../src/utils/insectNoteRevisions.js';
import { SUSPICIOUS_PLANT_NAME_SET } from '../../dataLiteBuilders.mjs';
import { PUBLIC_DIR, ROOT } from '../config.mjs';

const NORMALIZED_DATA_DIR = path.join(ROOT, 'normalized_data');

function pickFirstExistingPath(candidates) {
  for (const candidate of candidates) {
    if (candidate && fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function findLatestBackupPath(dirPath, prefix) {
  try {
    if (!fs.existsSync(dirPath)) return null;
    const files = fs
      .readdirSync(dirPath)
      .filter((name) => name.startsWith(prefix))
      .map((name) => ({
        name,
        fullPath: path.join(dirPath, name),
        mtimeMs: fs.statSync(path.join(dirPath, name)).mtimeMs || 0,
      }))
      .sort((a, b) => b.mtimeMs - a.mtimeMs);
    if (files.length === 0) return null;
    return files[0].fullPath;
  } catch {
    return null;
  }
}

// 必須CSVが無ければ理由を表示して null を返す
export function resolveSourceCsvPaths() {
  const insectsCsvPath = pickFirstExistingPath([
    path.join(NORMALIZED_DATA_DIR, 'insects.csv'),
    path.join(PUBLIC_DIR, 'insects.csv'),
  ]);
  const hostplantsCsvPath = pickFirstExistingPath([
    path.join(NORMALIZED_DATA_DIR, 'hostplants.csv'),
    path.join(PUBLIC_DIR, 'hostplants.csv'),
  ]);
  const generalNotesCsvPath =
    pickFirstExistingPath([
      path.join(NORMALIZED_DATA_DIR, 'general_notes.csv'),
      path.join(PUBLIC_DIR, 'general_notes.csv'),
    ]) ||
    findLatestBackupPath(NORMALIZED_DATA_DIR, 'general_notes.csv.bak.');

  const requiredCsvs = [
    { label: 'insects', path: insectsCsvPath },
    { label: 'hostplants', path: hostplantsCsvPath },
  ];
  const missingRequiredCsvs = requiredCsvs.filter((item) => !item.path);
  if (missingRequiredCsvs.length > 0) {
    console.error('[meta] 必須CSVが見つからないため、メタページ生成を中止します。');
    missingRequiredCsvs.forEach((item) => {
      console.error(`  - ${item.label}`);
    });
    return null;
  }

  console.log(`[meta] insects CSV: ${insectsCsvPath}`);
  console.log(`[meta] hostplants CSV: ${hostplantsCsvPath}`);
  if (generalNotesCsvPath) {
    console.log(`[meta] general_notes CSV: ${generalNotesCsvPath}`);
  } else {
    console.warn('[meta] general_notes CSV が見つからないため、一般備考なしで生成します。');
  }
  return { insectsCsvPath, hostplantsCsvPath, generalNotesCsvPath };
}

// 読み込めないときは、その場で異常終了する
function loadCSV(filePath) {
  try {
    if (!fs.existsSync(filePath)) {
      console.error(`CSVファイルが見つかりません: ${filePath}`);
      console.error(`現在のディレクトリ: ${process.cwd()}`);
      console.error(`スクリプトのディレクトリ: ${path.join(ROOT, 'scripts')}`);
      throw new Error(`Missing CSV: ${filePath}`);
    }
    let csvContent = fs.readFileSync(filePath, 'utf-8');
    csvContent = csvContent.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

    // Remove BOM if present
    if (csvContent.charCodeAt(0) === 0xFEFF) {
      csvContent = csvContent.slice(1);
    }

    const result = Papa.parse(csvContent, {
      header: true,
      skipEmptyLines: true,
      delimiter: ',',
      quoteChar: '"',
      escapeChar: '"'
    });

    if (result.errors && result.errors.length > 0) {
      console.error(`CSV parsing errors for ${filePath}:`, result.errors);
    }

    return result.data;
  } catch (error) {
    console.error(`CSVファイルの読み込みエラー: ${error.message}`);
    process.exit(1);
  }
}

// 葉・茎などの部位名や植物以外の資源名だけの食草行を除き、備考は公開用の区分に直して返す
export function loadSourceRows({ insectsCsvPath, hostplantsCsvPath, generalNotesCsvPath }) {
  const insectsData = loadCSV(insectsCsvPath);
  const hostplantsDataRaw = loadCSV(hostplantsCsvPath);
  const hostplantsData = hostplantsDataRaw.filter((row) => !SUSPICIOUS_PLANT_NAME_SET.has((row.plant_name || '').trim()));
  const filteredHostplants = hostplantsDataRaw.length - hostplantsData.length;
  if (filteredHostplants > 0) {
    console.warn(`[meta] filtered suspicious hostplant rows: ${filteredHostplants}`);
  }
  const generalNotesData = generalNotesCsvPath ? projectInsectNotes(loadCSV(generalNotesCsvPath)) : [];
  return { insectsData, hostplantsData, generalNotesData };
}
