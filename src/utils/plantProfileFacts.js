import { normalizePlantProfileText } from './plantProfileText.js';

// 植物プロフィール（『日本の野生植物』など）を、植物ページに並べる項目 [{ key, label, value }] にする。
// 出典は項目に混ぜず、プロフィール末尾の SourceCitation に集約する（サイト共通の控えめ表記）

const LABELS_JA = {
  sourcePlantName: '出典上の植物名',
  scientificName: '出典上の学名',
  family: '出典上の科名',
  genus: '属',
  flowerPeriod: '花期',
  distribution: '分布',
  habitat: '生育環境',
  similarTaxa: '比較対象',
  distinguishingFeatures: '類似種との見分け方',
};

const LABELS_EN = {
  sourcePlantName: 'Source plant name',
  scientificName: 'Source scientific name',
  family: 'Source family',
  genus: 'Genus',
  flowerPeriod: 'Flowering',
  distribution: 'Distribution',
  habitat: 'Habitat',
  similarTaxa: 'Compared with',
  distinguishingFeatures: 'Identification',
};

const getLabels = (isEnglish) => (isEnglish ? LABELS_EN : LABELS_JA);

// 食草を探す場所や時期、識別に関わる項目を表示。生活型・大きさは原データに残す。
const PROFILE_FACT_KEYS = [
  'distribution',
  'habitat',
  'flowerPeriod',
  'similarTaxa',
  'distinguishingFeatures',
];

/** プロフィールに記載のある項目だけを、決まった順に並べる */
export const buildPlantProfileFacts = (profile, isEnglish) => {
  if (!profile) return [];
  const labels = getLabels(isEnglish);
  const facts = PROFILE_FACT_KEYS
    .map((key) => ({ key, label: labels[key], value: normalizePlantProfileText(profile[key]) }))
    .filter((fact) => fact.value);
  const identification = profile.identification;
  if (identification?.text) {
    const genusOnly = identification.kind.startsWith('genus_');
    facts.unshift({
      key: 'identification',
      label: genusOnly ? (isEnglish ? 'Genus traits' : '属の特徴') : (isEnglish ? 'Identification' : '見分け方'),
      value: identification.text,
    });
    const distribution = facts.find(fact => fact.key === 'distribution');
    if (distribution && identification.specimen) distribution.label = isEnglish ? 'Specimen record' : '採集記録';
  }
  return facts;
};

// 形質は先に本文として読ませる。単独の分布・花期などは見出しと項目名を重複させない。
export const plantProfilePresentation = (facts, isEnglish) => {
  const lead = facts.find(fact => ['identification', 'distinguishingFeatures'].includes(fact.key));
  const single = !lead && facts.length === 1;
  const intro = single ? facts[0] : lead;
  const fields = facts.filter(fact => {
    if (fact === intro) return false;
    if (fact.key !== 'similarTaxa' || !lead) return true;
    // 「コメツガ」の一部を「ツガ」として扱わない。
    const names = lead.value.match(/[ァ-ヶー]+/gu) || [];
    return !fact.value.split('、').every(name => names.includes(name.trim()));
  });
  return {
    heading: single ? intro.label : (isEnglish ? 'Plant Profile' : '特徴'),
    paragraphs: intro ? intro.value.split('\n') : [],
    fields,
  };
};

/**
 * 同じ植物として扱う別の名前で載っているプロフィール（キハダに対するミヤマキハダなど）。
 * どの名前の記述か分かるよう、出典上の植物名・学名・科名は、記載がなくてもその旨を示して先頭に並べる。
 */
export const buildAdditionalPlantProfileEntries = (additionalProfiles, isEnglish) => {
  if (!Array.isArray(additionalProfiles)) return [];
  const labels = getLabels(isEnglish);
  const missingValue = isEnglish ? 'Not stated in this profile' : 'このプロフィールには記載なし';

  return additionalProfiles
    .filter((profile) => profile && typeof profile === 'object')
    .map((profile, index) => {
      const sourcePlantName = normalizePlantProfileText(profile.sourcePlantName) || missingValue;
      const scientificName = String(profile.scientificName || '').trim();
      const family = [profile.family, profile.familyLatin]
        .map((value) => String(value || '').trim())
        .filter((value, valueIndex, values) => value && values.indexOf(value) === valueIndex)
        .join(' / ');
      const genus = normalizePlantProfileText(profile.genusJp);

      return {
        key: [profile.sourcePlantName, profile.source, profile.page, profile.printedPage, index]
          .filter((value) => value !== undefined && value !== null && value !== '')
          .join(':'),
        profile,
        sourcePlantName,
        facts: [
          { key: 'sourcePlantName', label: labels.sourcePlantName, value: sourcePlantName },
          {
            key: 'scientificName',
            label: labels.scientificName,
            value: scientificName || missingValue,
            isScientificName: Boolean(scientificName),
          },
          { key: 'family', label: labels.family, value: family || missingValue },
          ...(genus ? [{ key: 'genus', label: labels.genus, value: genus }] : []),
          ...buildPlantProfileFacts(profile, isEnglish),
        ],
      };
    });
};
