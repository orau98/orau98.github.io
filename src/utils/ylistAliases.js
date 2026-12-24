// YList の別名には書誌のカンマや入れ子の括弧も含まれる。
// 対応が取れる括弧の内側だけを保護し、原文の余分な開き括弧で次の別名を隠さない。
export function splitYListAliases(value = '') {
  const source = String(value ?? '').trim();
  if (!source) return [];
  const opens = [];
  const matched = new Set();
  for (let i = 0; i < source.length; i += 1) {
    if (/[（(]/.test(source[i])) opens.push(i);
    else if (/[）)]/.test(source[i]) && opens.length) matched.add(opens.pop());
  }

  const aliases = [];
  let start = 0;
  let depth = 0;
  for (let i = 0; i < source.length; i += 1) {
    if (matched.has(i)) depth += 1;
    else if (/[）)]/.test(source[i]) && depth > 0) depth -= 1;
    if (depth || !/[、,，;；]/.test(source[i])) continue;
    // 括弧の外に続く命名上の注も、独立した別名にはしない。
    if (source[i] === ',' && /^\s*(?:sub nom\.|sp\. nov\.)/i.test(source.slice(i + 1))) continue;
    const alias = source.slice(start, i).trim();
    if (alias) aliases.push(alias);
    start = i + 1;
  }
  const last = source.slice(start).trim();
  if (last) aliases.push(last);
  return aliases;
}
