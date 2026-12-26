// 統合CSVデータの解析・処理ユーティリティ
// 今のビルドは使わない。旧形式の変換が、不明な観察の種類や利用部位を推測で補わないことを
// tests/host-record-evidence.test.mjs で確かめ続けるために残している

/**
 * 統合CSVの食草データを解析して標準形式に変換
 * @param {Object} row - CSVの行データ
 * @returns {Array} - 標準化された食草配列
 */
export const parseIntegratedHostPlants = (row) => {
  const hostPlants = [];
  
  // 主要食草1-10を処理
  for (let i = 1; i <= 10; i++) {
    const plantName = row[`主要食草${i}`]?.trim();
    const plantFamily = row[`主要食草科${i}`]?.trim();
    const observationType = row[`観察タイプ${i}`]?.trim();
    const plantPart = row[`利用部位${i}`]?.trim();
    const lifeStage = row[`利用ステージ${i}`]?.trim();
    const reference = row[`出典${i}`]?.trim();
    const notes = row[`食草備考${i}`]?.trim();
    
    // 食草データが存在し、かつ"不明"でない場合のみ追加
    // 空文字列やundefinedの場合は追加しない（昆虫自体は表示対象）
    if (plantName && plantName !== '不明' && plantName !== '') {
      // 標準的な表示用文字列を作成（既存システムとの互換性）
      let displayName = plantName;
      if (plantFamily) {
        displayName += `（${plantFamily}）`;
      }
      
      // 詳細情報付きオブジェクトとして格納
      hostPlants.push({
        name: plantName,
        family: plantFamily || '',
        displayName: displayName,
        observationType: observationType || '',
        plantPart: plantPart || '',
        lifeStage: lifeStage || '',
        reference: reference || '',
        notes: notes || '',
        isDetailed: true  // 詳細情報付きであることを示すフラグ
      });
    }
  }
  
  return hostPlants;
};

/**
 * フォールバック処理: 統合データが利用できない場合の処理
 * @param {Array} legacyData - 従来形式のデータ
 * @returns {Array} - 統合データ形式に変換されたデータ
 */
export const convertLegacyToIntegratedFormat = (legacyData, insectType = 'moth') => {
  return legacyData.map((item) => {
    // 食草データを新形式に変換
    const hostPlantsDetailed = (item.hostPlants || []).map(plantText => ({
      name: plantText.replace(/（.*）$/, ''), // 科名を除去
      family: extractFamily(plantText),
      displayName: plantText,
      observationType: '', // 既存データでは不明
      plantPart: '',
      lifeStage: '',
      reference: '', // 既存データでは不明
      notes: '',
      isDetailed: false // 推定データであることを示す
    }));
    
    return {
      ...item,
      hostPlantsDetailed: hostPlantsDetailed,
      emergenceTimeDetailed: item.emergenceTime ? [{ 
        period: item.emergenceTime, 
        source: '', 
        region: '', 
        notes: '' 
      }] : [],
      type: insectType,
      dataSource: 'legacy'
    };
  });
};

/**
 * 科名を抽出するヘルパー関数
 * @param {string} plantText - 植物名テキスト
 * @returns {string} - 科名
 */
const extractFamily = (plantText) => {
  const match = plantText.match(/（([^）]+科)）/);
  return match ? match[1] : '';
};
