import { EN_SITE_NAME } from './englishNaming.js';

/**
 * 植物ページの title と説明文。
 * 科・目・属のページ（isTaxonPage）は属する植物の一覧として、植物のページは載せている記録の種類に合わせて書く。
 * 静的ページの文言（scripts/lib/meta/ja/plantPage.mjs・en/plantPage.mjs）とは別で、アプリ内で移動してきたときに使う。
 */
export const buildPlantPageSeoText = ({
  isEnglish,
  isTaxonPage,
  name,
  primaryName,
  japaneseReference,
  familyLabel,
  memberCount,
  hasProfile,
  hasFloraRecords,
  hasCollectionRecords,
}) => {
  if (isEnglish) {
    return isTaxonPage ? {
      title: `${primaryName} plant index | ${EN_SITE_NAME}`,
      description: `${primaryName}. Browse plants in this group and the insects linked to them.`,
    } : {
      title: `${primaryName} | Plant profile from Japan`,
      description: `${primaryName}. ${japaneseReference || 'Japanese names are shown only as local references.'} Review the related insects, photos, and network links for this plant.`,
    };
  }
  if (isTaxonPage) {
    const count = memberCount ? `（${memberCount}種）` : '';
    return {
      title: `${name}の植物一覧 | 昆虫植物図鑑`,
      description: `${name}に属する植物${count}の一覧と、各植物を利用する昆虫情報。`,
    };
  }
  const family = familyLabel || '植物';
  if (hasProfile) {
    return {
      title: `${name} - 植物プロフィールと関連昆虫 | 昆虫植物図鑑`,
      description: `${name}の形態・分布・類似種との見分け方（${family}）と、当サイトに登録済みの関連昆虫・写真を掲載。`,
    };
  }
  if (hasFloraRecords) {
    return {
      title: `${name} - 植物相調査の記録 | 昆虫植物図鑑`,
      description: `${name}の植物相調査の記録。調査地・採集日または調査年と出典を掲載しています。`,
    };
  }
  if (hasCollectionRecords) {
    return {
      title: `${name} - 植物の詳細と関連昆虫 | 昆虫植物図鑑`,
      description: `${name}に関わる昆虫情報（${family}）。食草・訪花・摂食未確認の記録を区別して掲載。`,
    };
  }
  return {
    title: `${name} - 食草植物の詳細 | 昆虫植物図鑑`,
    description: `${name}を食草とする昆虫情報（${family}）。関連する昆虫の一覧や写真ギャラリーを掲載。`,
  };
};
