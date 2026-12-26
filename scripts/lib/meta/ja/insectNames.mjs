// 昆虫の和名と別名の整え方。
// アプリに配るデータ（src/utils/normalizedDataParser.js）は、和名の括弧の中の別名を分け、「／」では別名を区切らない。
// ここは括弧を和名に残し、「／」でも区切る（例: species-H668 の題名は、静的ページだけ括弧付きになる）。
import { isYearOnly, normalizeJapaneseInsectName } from '../../../../src/utils/insectNameAliases.js';

// 年号だけが和名欄に混入するケース（例: "1758)"）と1文字の名前は、和名なしとして扱う
export function getUsableJapaneseName(value) {
  const japaneseName = normalizeJapaneseInsectName(value);
  return isYearOnly(japaneseName) || japaneseName.length < 2 ? '' : japaneseName;
}

export function uniqueNonEmpty(values = []) {
  const seen = new Set();
  const result = [];
  values.forEach((value) => {
    const text = String(value || '').trim();
    if (!text || seen.has(text)) return;
    seen.add(text);
    result.push(text);
  });
  return result;
}

export function splitAlternativeNames(value = '') {
  return normalizeJapaneseInsectName(value)
    .split(/[、，,;；／/]/)
    .map((name) => name.trim())
    .filter(Boolean);
}

export function combineInsectAlternativeNames(row = {}) {
  return uniqueNonEmpty([
    ...splitAlternativeNames(row.old_japanese_name),
    ...splitAlternativeNames(row.alternative_name),
    ...splitAlternativeNames(row.other_names),
  ]).join('、');
}
