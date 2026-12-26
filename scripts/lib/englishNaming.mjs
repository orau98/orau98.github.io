// 英語ページの生成側も、アプリと同じ英語表記と slug の規則を使う（別々に持つと片方だけ直って食い違う）
export {
  EN_SITE_NAME,
  EN_TYPE_LABELS,
  EN_TYPE_PLURALS,
  ENGLISH_NAMING_NOTICE,
  stripScientificAuthor,
  slugifyScientificLabel,
  getPrimaryEnglishName,
  buildJapaneseReferenceLabel,
} from '../../src/utils/englishNaming.js';
