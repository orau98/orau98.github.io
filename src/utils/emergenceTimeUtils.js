// 備考欄から成虫発生時期を抽出するユーティリティ関数

/**
 * 備考文字列から成虫発生時期の情報を抽出
 * @param {string} notes - 備考文字列
 * @returns {object} - { emergenceTime: string, notes: string }
 */
export const extractEmergenceTime = (notes) => {
  if (!notes || typeof notes !== 'string') {
    return { emergenceTime: '', notes: notes || '' };
  }

  // 成虫発生時期のパターンを検出
  const emergencePatterns = [
    /成虫発生時期:\s*([^;。\n]+)/,
    /成虫出現時期:\s*([^;。\n]+)/,
    /羽化時期:\s*([^;。\n]+)/,
    /発生時期:\s*([^;。\n]+)/,
    /出現時期:\s*([^;。\n]+)/,
    /成虫は\s*([0-9～〜~-]+月[^;。\n]*)/,
    /([0-9～〜~-]+月[^;。\n]*(?:発生|出現|羽化))/
  ];

  let emergenceTime = '';
  let remainingNotes = notes;

  // 各パターンをチェック
  for (const pattern of emergencePatterns) {
    const match = notes.match(pattern);
    if (match) {
      emergenceTime = match[1].trim();
      // マッチした部分を除去
      remainingNotes = notes.replace(match[0], '').trim();
      // セミコロンや句点で区切られた場合の処理
      remainingNotes = remainingNotes.replace(/^[;。、\s]+/, '').trim();
      break;
    }
  }

  // 簡易な「3-10月」のみでも拾うフォールバック
  if (!emergenceTime) {
    const simple = notes.match(/([0-9０-９]{1,2}(?:[~〜－ーｰ-][0-9０-９]{1,2})?月[^;。\n]*)/);
    if (simple) {
      emergenceTime = simple[1].trim();
      remainingNotes = notes.replace(simple[0], '').trim().replace(/^[;。、\s]+/, '').trim();
    }
  }

  return {
    emergenceTime: emergenceTime,
    notes: remainingNotes
  };
};

/**
 * 成虫発生時期データの正規化
 * @param {string} emergenceTime - 抽出された成虫発生時期
 * @returns {string} - 正規化された発生時期
 */
export const normalizeEmergenceTime = (emergenceTime) => {
  if (!emergenceTime) return '';

  // 不要な文字や表現を除去
  let normalized = emergenceTime
    .replace(/^[、。;:\s]+/, '')  // 先頭の句読点除去
    .replace(/[、。;:\s]+$/, '')  // 末尾の句読点除去
    .replace(/初旬/g, '上旬')     // 「初旬」を「上旬」に統一
    .replace(/成虫は/, '')       // 「成虫は」を除去
    .replace(/に発生/, '')       // 「に発生」を除去
    .replace(/頃発生/, '頃')     // 「頃発生」を「頃」に
    .replace(/頃出現/, '頃')     // 「頃出現」を「頃」に
    .replace(/頃羽化/, '頃')     // 「頃羽化」を「頃」に
    .trim();

  return normalized;
};
