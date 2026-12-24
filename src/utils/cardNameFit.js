// 一覧のカードに並べる名前の数を、「他N種」まで入るように決める。
// CSSの行数制限（line-clamp）は行末の「他N種」から切ってしまうので、出す名前のほうを減らす。

// 1文字の幅（文字サイズに対する比）。サイトの字詰め（palt）で実測した平均より少し広めにとる
const getCharWidth = (char) => {
  if (char === ' ') return 0.3;
  if (/[0-9]/.test(char)) return 0.62;
  if (/[、。・（）「」]/.test(char)) return 0.55;
  if (/[\u3040-\u30FF]/.test(char)) return 0.95;
  return /[…\u2E80-\uFFEF]/.test(char) ? 1.02 : 0.57;
};

const getTextWidth = (text) => Array.from(text).reduce((sum, char) => sum + getCharWidth(char), 0);

// 行の途中で分けられない単位に分ける。日本語は1文字ずつ（行頭に来ない「、」「ー」「ッ」などは前の字に付ける）、
// 学名・英名は語ごと
const splitUnits = (text) =>
  text.match(/ |[^ \u2E80-\uFFEF]+|[（「]?[\u2E80-\uFFEF][、。・）」ー々ァィゥェォッャュョヮヵヶ]*/g) || [];

const fitsInLines = (units, lineWidths) => {
  let line = 0;
  let used = 0;
  for (const { text, width } of units) {
    if (used + width <= lineWidths[line]) {
      used += width;
    } else if (text !== ' ') { // 行末の空白は次の行に持ち越さない
      line += 1;
      while (line < lineWidths.length && width > lineWidths[line]) line += 1;
      if (line >= lineWidths.length) return false;
      used = width;
    }
  }
  return true;
};

/**
 * names を先頭から何件出せるか（1件以上）。1件でも入りきらないときは1件とし、行を増やして全部見せる。
 *  - lineWidths: 各行の幅（文字サイズに対する比）。幅が分からないときは max 件まで
 *  - total: 名前の全件数。出さない分は moreLabel(残りの件数) を行末に添える前提で数える
 */
export const countFittingNames = (names, { lineWidths, max = names.length, total = names.length, separator = '、', moreLabel }) => {
  const limit = Math.min(max, names.length);
  if (!lineWidths) return limit;
  for (let count = limit; count > 1; count -= 1) {
    const units = splitUnits(names.slice(0, count).join(separator)).map((text) => ({ text, width: getTextWidth(text) }));
    if (total > count) {
      const label = moreLabel(total - count).trim();
      units.push({ text: ' ', width: getCharWidth(' ') }, { text: label, width: getTextWidth(label) });
    }
    if (fitsInLines(units, lineWidths)) return count;
  }
  return Math.min(1, limit);
};

/**
 * カード1枚の幅から、名前に使える各行の幅（文字サイズに対する比）を求める。長さの単位は rem。
 *  - chrome: 枠線・余白・写真など、名前に使えない幅
 *  - lead: 行頭のラベルの幅。indent なら2行目以降もラベルの右に揃える
 */
export const getNameLineWidths = (columnWidth, { lines, chrome, lead = 0, indent = false, textSize }) => {
  if (!(columnWidth > 0)) return null;
  const inner = columnWidth - chrome;
  return Array.from({ length: lines }, (_, index) => (inner - (index === 0 || indent ? lead : 0)) / textSize);
};
