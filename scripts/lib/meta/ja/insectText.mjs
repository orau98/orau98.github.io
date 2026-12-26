// 日本語の種ページに載せる文章と検索語。どれも昆虫1種の記録だけから決まる。
import { isValidPlantName } from '../../dataLiteBuilders.mjs';
import { splitAlternativeNames, uniqueNonEmpty } from './insectNames.mjs';
import { normalizePlantName } from './plantNames.mjs';

// 食草欄の文字列を植物名に分ける。区切りはセミコロンと読点で、植物名でない断片と重複は除く
export function parseHostPlantNames(hostPlants) {
  return [...new Set(hostPlants.split(/[;；、,，]/)
    .map(p => p.trim())
    .filter(p => p && p !== '' && p !== '不明')
    .map(p => p.replace(/につく[。．]?$/g, '').trim()) // Remove "につく。"
    .flatMap(p => {
      // Handle patterns like "クマノミズキ (以上ミズキ科)" - extract individual plant names
      const familyMatch = p.match(/^(.+?)\s*\(\s*以上[^)]*科\s*\)$/);
      if (familyMatch) {
        // Split individual plant names before the family annotation
        const plantNames = familyMatch[1].split(/[、，,]/).map(name => name.trim()).filter(name => name);
        return plantNames;
      }
      return [p];
    })
    .filter(p => p)
    .filter(p => {
      // Filter out non-plant texts
      if (p.includes('害虫') || p.includes('であり')) return false;
      if (p === '農業') return false;
      // Must have at least one Japanese or alphabetic character
      if (!/[ぁ-んァ-ヶー一-龠a-zA-Z]/.test(p)) return false;
      const normalized = normalizePlantName(p);
      if (!isValidPlantName(normalized)) return false;
      return true;
    }))];
}

// 「成虫は5月から8月に出現。」のような文章から、時期の部分だけを取り出す
function extractEmergencePeriod(emergenceTime) {
  const rawText = (emergenceTime || '').trim();
  if (rawText === '' || rawText === '不明') return '';
  // 先頭の「成虫は」「成虫の」を除去
  let t = rawText.replace(/^成虫[はの]/, '').trim();
  // 句点・読点で打ち切り（30文字以内の位置のみ）
  const cutIdx = t.search(/[。．、,，]/);
  if (cutIdx !== -1 && cutIdx <= 30) {
    t = t.substring(0, cutIdx);
  } else {
    t = t.substring(0, 25);
  }
  // 打ち切り後に末尾の「に出現」「に発生」「で出現」「出現し」「に出る」を除去
  t = t.replace(/(?:に出現|に発生|で出現|出現し|に出る)$/, '').trim();
  // 末尾が時期らしい語（月・旬・頃・季節）で終わっている場合のみ有効
  // それ以外（動詞・助詞・名詞など）で終わる場合は不自然なので空文字を返す
  if (!/[月旬頃秋春夏冬]$/.test(t)) {
    return '';
  }
  return t;
}

function extractScientificGenus(scientificName = '') {
  const match = String(scientificName || '').trim().match(/^([A-Z][a-zA-Z-]+)/);
  return match ? match[1] : '';
}

export function buildInsectKeywordList({ insect, familyName, typeLabel, hostPlants }) {
  const scientificName = insect.scientificName || '';
  const hostPlantKeywordList = uniqueNonEmpty(
    hostPlants
      .slice(0, 12)
      .map((plant) => normalizePlantName(plant))
      .filter(isValidPlantName),
  );
  return uniqueNonEmpty([
    insect.japaneseName,
    ...splitAlternativeNames(insect.alternativeNames),
    scientificName,
    extractScientificGenus(scientificName),
    familyName,
    typeLabel,
    '昆虫',
    '昆虫 食草',
    '食草',
    '寄主植物',
    '幼虫 食草',
    '昆虫図鑑',
    ...hostPlantKeywordList,
  ]);
}

const DESCRIPTION_MAX_LENGTH = 160;

// 末尾の定型句が必ず入るよう、備考は残りの文字数に収まる最初の1文（長ければ途中）までにする
function completeDescription(lead, remarks, closing) {
  const available = Math.max(0, DESCRIPTION_MAX_LENGTH - closing.length - lead.length);
  const sentenceEnd = remarks.search(/[。．]/);
  const snippet = (sentenceEnd !== -1 && sentenceEnd < available)
    ? remarks.substring(0, sentenceEnd + 1)
    : remarks.substring(0, available);
  return `${lead}${snippet}${closing}`.replace(/"/g, '');
}

// description と og:description。食草の記録が無い種では両方に同じ文章を使う
export function buildInsectDescriptions({ insect, familyName, hostPlants, flowerPlantCount, unknownFlowerStage = false }) {
  const subject = `${insect.japaneseName}（${familyName}）`;
  // HTML タグやダブルクォートを除去して plain text 化
  const remarks = (insect.remarks || '').trim().replace(/<[^>]*>/g, '').replace(/"/g, '');
  const flowerSentence = flowerPlantCount > 0
    ? `${unknownFlowerStage ? '訪花' : '成虫の訪花'}記録を${flowerPlantCount}項目掲載（食草とは別集計）。`
    : '';

  if (hostPlants.length === 0) {
    const scientificNamePart = insect.scientificName ? `${insect.scientificName.replace(/"/g, '')}。` : '';
    const lead = `${subject}は${scientificNamePart}`;
    const description = completeDescription(lead, remarks, '食草・寄主植物・生態についての情報。') + flowerSentence;
    return { description, ogDescription: description };
  }

  const emergencePeriod = extractEmergencePeriod(insect.emergenceTime);
  const emergenceSentence = emergencePeriod ? `成虫は${emergencePeriod}に出現。` : '';
  const plantList = hostPlants.slice(0, 3).join('、');
  const plantCount = hostPlants.length > 3 ? `など${hostPlants.length}項目` : `${hostPlants.length}項目`;
  const lead = `${subject}の食草・寄主植物の記録は${plantList}${plantCount}。${emergenceSentence}`;
  const ogPlantList = hostPlants.slice(0, 5).join('、');
  const ogPlantSuffix = hostPlants.length > 5 ? 'など' : '';
  return {
    description: completeDescription(lead, remarks, '寄主植物・生態の詳細情報。') + flowerSentence,
    ogDescription: `${subject}の食草は${ogPlantList}${ogPlantSuffix}。${emergenceSentence}寄主植物・生態の詳細情報。`.replace(/"/g, ''),
  };
}

export function buildInsectFaqItems({ name, hostPlants, hasCitations, unknownFlowerStage = false }) {
  if (hostPlants.length === 0) return [];
  const plantList = hostPlants.slice(0, 5).join('、');
  const plantSummary = hostPlants.length > 5
    ? `${plantList}など${hostPlants.length}項目`
    : `${plantList}の${hostPlants.length}項目`;
  return [
    {
      question: `${name}の食草・寄主植物は何ですか？`,
      answer: `${name}の食草・寄主植物として、このページでは${plantSummary}を掲載しています。`,
    },
    {
      question: `${name}の食草・寄主植物は何項目掲載されていますか？`,
      answer: `整理済みデータでは、${name}の食草・寄主植物として${hostPlants.length}項目が記録されています。科・属などの総称を含むため、植物の種数とは異なります。${unknownFlowerStage ? '訪花' : '成虫の訪花'}記録は別に掲載しています。`,
    },
    {
      question: `${name}の食草情報の出典はどこで確認できますか？`,
      answer: hasCitations
        ? `このページの出典欄で、${name}の食草・寄主植物情報に関係する文献やデータ出典を確認できます。`
        : `このページの食草リストと各植物ページを確認し、報告や同定に使う場合は元データの出典を確認してください。`,
    },
  ];
}
