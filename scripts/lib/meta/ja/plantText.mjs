// 日本語の植物ページの説明文（検索結果・SNS共有用）とよくある疑問。
// relations は describePlantRelations の結果。
import { buildPlantProfileMetaDescription } from './plantProfile.mjs';

// description と og:description。昆虫の記録が無い植物では、プロフィールか植物相調査の文章を両方に使う
export function buildPlantDescriptions({
  name,
  relatedInsects,
  relations,
  profile,
  plantDetail,
  plantFamily,
  floraOnly,
}) {
  if (relatedInsects.length === 0) {
    const description = floraOnly
      ? `${name}の植物相調査の記録。調査地・採集日または調査年と出典を掲載しています。`
      : buildPlantProfileMetaDescription(name, profile || {}, plantDetail, plantFamily);
    return { description, ogDescription: description };
  }

  const { hasCollection, hasSubstrate, relationSummary } = relations;
  const hasOtherAssociation = hasCollection || hasSubstrate;
  // description: 昆虫数・内訳 + 代表的な昆虫名 + 末尾句
  const representatives = relatedInsects.slice(0, 3).map(i => i.japaneseName).join('、');
  const base = `${name}${hasOtherAssociation ? 'に関わる' : 'の利用記録がある'}昆虫は${relatedInsects.length}種。${relationSummary}。`;
  const suffix = hasOtherAssociation ? `${representatives}などの昆虫の記録と出典。`
    : `${representatives}など${name}につく幼虫・成虫の種類と生態情報。`;
  const ogInsects = relatedInsects.slice(0, 5).map(i => i.japaneseName).join('、');
  const ogInsectsSuffix = relatedInsects.length > 5 ? 'など' : '';
  return {
    description: (base + suffix).replace(/"/g, ''),
    ogDescription: `${name}${hasOtherAssociation ? 'に関わる' : 'を利用する'}昆虫: ${ogInsects}${ogInsectsSuffix}。${relationSummary}。`.replace(/"/g, ''),
  };
}

// 関連昆虫が少ないページには付けない
export function buildPlantFaqItems({ name, relatedInsects, relations, hasCitations }) {
  if (relatedInsects.length < 5) return [];
  const { hasCollection, hasSubstrate, insectGroups, relationSummary } = relations;
  const hasOtherAssociation = hasCollection || hasSubstrate;
  const insectList = relatedInsects.slice(0, 5).map((insect) => insect.japaneseName).join('、');
  const insectSummary = relatedInsects.length > 5
    ? `${insectList}など${relatedInsects.length}種`
    : `${insectList}の${relatedInsects.length}種`;
  const typeBreakdown = insectGroups.map(({ label, insects }) => `${label}${insects.length}種`).join('、');
  const typeSummary = hasOtherAssociation ? '' : `分類群の内訳は${typeBreakdown || `計${relatedInsects.length}種`}です。`;
  return [
    {
      question: `${name}につく虫は何種ありますか？`,
      answer: `昆虫植物図鑑の整理済みデータでは、${name}${hasOtherAssociation ? 'に関わる' : 'の利用記録がある'}昆虫を${relatedInsects.length}種掲載しています。${relationSummary}。${typeSummary}`,
    },
    {
      question: `${name}の${hasSubstrate ? '食草・訪花・枯死木等の利用' : hasCollection ? '食草・訪花・採集' : '食草利用と訪花'}を見分けるには？`,
      answer: `${name}${hasOtherAssociation ? 'に関わる' : 'を利用する'}昆虫として、このページでは${insectSummary}を掲載しています。一覧の「食草・寄主記録」と「${relations.unknownFlowerStage ? '訪花' : '成虫の訪花'}」${hasCollection ? 'と「採集記録」' : ''}${hasSubstrate ? 'と「枯死木等の利用（摂食未確認）」' : ''}を区別し、各昆虫名から${hasOtherAssociation ? '記録の内容と出典' : '利用段階・部位・出典'}を確認できます。`,
    },
    {
      question: `${name}の食草記録の出典はどこで確認できますか？`,
      answer: hasCitations
        ? `このページの出典欄で、${name}${hasOtherAssociation ? 'に関わる昆虫の記録' : 'を利用する昆虫の食草・寄主植物情報'}に関係する文献やデータ出典を確認できます。`
        : `このページの関連昆虫リストと各昆虫ページを確認し、報告や同定に使う場合は元データの出典を確認してください。`,
    },
  ];
}
