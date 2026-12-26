// 植物名の表記をそろえる規則。同じ植物を1ページにまとめるためのキー（plantPageKey）もここで決める。

export function normalizePlantName(plantName) {
  if (!plantName || typeof plantName !== 'string') {
    return plantName;
  }

  // 全角スペースを半角スペースに統一
  let normalized = plantName.replace(/　/g, ' ');

  // 先頭のカンマ・読点を除去（例：「,コウマゴヤシ」→「コウマゴヤシ」）
  normalized = normalized.replace(/^[,、，]+\s*/, '');

  // 全角括弧を半角括弧に統一
  normalized = normalized.replace(/（/g, '(').replace(/）/g, ')');

  // 「科名の植物名」形式を「植物名(科名)」形式に変換
  normalized = normalized.replace(/^([^の]+科)の(.+)$/g, '$2($1)');

  // 「以上」を削除（例：「(以上クルミ科)」→「(クルミ科)」）
  normalized = normalized.replace(/\(以上([^)]+)\)/g, '($1)');

  // 括弧直後に混入した読点・カンマを除去（例: "ヨモギ(，キク科)"）
  normalized = normalized.replace(/\(\s*[，,、]+\s*/g, '(');

  // 科名の前後のスペースを統一（スペースなしに）
  normalized = normalized.replace(/\s*\(\s*([^)]+科)\s*\)/g, '($1)');

  // 「によって」「による」「からの」「での」「における」などの余分なテキストを削除
  normalized = normalized.replace(/\s*(によって|による|から|での|における|羽化|採卵|飼育|記録|例が|ある).*$/g, '');

  // 括弧内の余分なテキストも削除（科名以外）
  normalized = normalized.replace(/\s*\([^)]*によって[^)]*\)/g, '');
  normalized = normalized.replace(/\s*\([^)]*による[^)]*\)/g, '');

  // 連続するスペースを1つに
  normalized = normalized.replace(/\s+/g, ' ');

  // 前後の空白を削除
  normalized = normalized.trim();

  return normalized;
}

// --- 植物ページの統合キー（同名植物の分裂バグ対策）---
// 末尾の科名括弧 "(...科)" を植物名の識別子から切り離す。これにより
// 「サクラ」と「サクラ(バラ科)」のように科名の有無で分裂していた同名植物が
// 1つの正規ページ（基底名）に統合される。科名はページ本文の属性として別途表示する。
export function extractPlantFamilySuffix(name) {
  if (!name || typeof name !== 'string') return '';
  const m = name.match(/[(（]\s*([^()（）]*科)\s*[)）]\s*$/);
  return m ? m[1].trim() : '';
}

function stripPlantFamilySuffix(name) {
  if (!name || typeof name !== 'string') return name;
  return name.replace(/\s*[(（]\s*[^()（）]*科\s*[)）]\s*$/, '').trim();
}

// 植物ページの正規キー: 正規化した上で末尾の科名を除いた基底名を返す
export function plantPageKey(name) {
  return stripPlantFamilySuffix(normalizePlantName(name));
}

export function normalizePlantFamilyLabel(value) {
  if (!value || typeof value !== 'string') return '';
  return value
    .replace(/　/g, ' ')
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/^[\s,，、]+/g, '')
    .replace(/[\s,，、]+$/g, '')
    .trim();
}

// ファイル名に使えない文字を置き換える。植物ページのURLと英語ページの有無の照合にも同じ名前を使う
export function toSafePlantFileName(name) {
  return name.replace(/[/\\?%*:|"<>]/g, '-');
}

// 植物ページの「別名」欄に出し、写真のファイル名探しにも使う別名
export function getPlantAliases(plantName) {
  const aliasToMainMap = {
    'セイヨウリンゴ': 'リンゴ',
    'ヨーロッパリンゴ': 'リンゴ',
    'セイヨウナシ': 'ナシ',
    'ヨーロッパナシ': 'ナシ',
    'セイヨウカラシナ': 'カラシナ',
    'セイヨウタンポポ': 'タンポポ',
    'セイヨウミザクラ': 'ミザクラ',
    'セイヨウアブラナ': 'アブラナ',
    'セイヨウハコヤナギ': 'ハコヤナギ'
  };

  // 逆引きマップ（メイン名から別名のリストへ）
  const mainToAliasesMap = {};
  for (const [alias, main] of Object.entries(aliasToMainMap)) {
    if (!mainToAliasesMap[main]) {
      mainToAliasesMap[main] = [];
    }
    mainToAliasesMap[main].push(alias);
  }

  // 植物名から基本名を抽出（科名などを除去）
  const basePlantName = plantName.split(/[（(]/)[0].trim();

  // この植物の別名を返す
  return mainToAliasesMap[basePlantName] || [];
}
