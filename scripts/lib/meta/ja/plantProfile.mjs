// 植物ページの「植物の特徴」欄と、プロフィールから作る説明文。
import { formatCitationAuthorYear, getBibliographyEntry } from '../../../../src/utils/bibliography.js';
import { buildSourceLabel as buildPlantProfileSourceLabel } from '../../../../src/utils/plantProfileText.js';
import { escapeHtml } from '../html.mjs';

// 植物プロファイル（『日本の野生植物』由来の生活形・樹高・花期・分布・生育環境・識別形質）の
// 表示ラベル。data-lite の detail.profile と対応する。
const PLANT_PROFILE_FIELDS = [
  ['habit', '生活形'],
  ['height', '樹高・草丈'],
  ['flowerPeriod', '花期'],
  ['distribution', '分布'],
  ['habitat', '生育環境'],
  ['similarTaxa', '比較対象'],
  ['distinguishingFeatures', '類似種との見分け方'],
];

// 植物メタページ本文に「植物の特徴」セクションを描画する。
// data-lite に実データ（detail.profile）がある植物のみ出力し、
// 各ページの独自テキスト量を増やして薄コンテンツによるインデックス未登録を回避する。
// 事実が1件も無い場合は空文字を返す（セクションごと出力しない）。
function renderSinglePlantProfileSection(
  displayPlantName,
  profile,
  detail = {},
  plantFamily = '',
  isAdditional = false,
) {
  const facts = PLANT_PROFILE_FIELDS
    .map(([key, label]) => [label, String(profile[key] || '').trim()])
    .filter(([, value]) => value);
  if (facts.length === 0) return '';

  const sourcePlantName = String(profile.sourcePlantName || displayPlantName).trim();
  const profileScientificName = String(
    profile.scientificName || (!isAdditional ? detail.scientificName : '') || '',
  ).trim();
  const familyLabel = String(
    profile.family || (!isAdditional ? (plantFamily || detail.familyName || detail.family) : '') || '',
  ).trim();
  const habit = String(profile.habit || '').trim();
  const leadSentence = habit
    ? `${sourcePlantName}は${habit}です。`
    : `${sourcePlantName}の形態・分布に関する基本情報です。`;

  const source = String(profile.source || '').trim();
  const sourceLabel = buildPlantProfileSourceLabel(profile);
  const entry = getBibliographyEntry(source);
  const authorYear = entry ? formatCitationAuthorYear(entry) : '';
  const sourceText = source ? `出典：${[authorYear, sourceLabel].filter(Boolean).join(' ')}` : '';

  const dlItems = facts
    .map(([label, value]) => `
          <dt>${escapeHtml(label)}</dt>
          <dd>${escapeHtml(value)}</dd>`)
    .join('');

  const sourceIdentityHtml = isAdditional ? `
          <dt>出典上の植物名</dt>
          <dd>${escapeHtml(sourcePlantName)}</dd>${profileScientificName ? `
          <dt>出典上の学名</dt>
          <dd>${escapeHtml(profileScientificName)}</dd>` : ''}${familyLabel ? `
          <dt>出典上の科名</dt>
          <dd>${escapeHtml(familyLabel)}</dd>` : ''}` : '';
  const heading = isAdditional
    ? `「${sourcePlantName}」としての植物プロフィール`
    : '植物の特徴';

  return `
      <section class="description plant-profile">
        <h3>${escapeHtml(heading)}</h3>
        <p>${escapeHtml(leadSentence)}</p>
        <dl>${sourceIdentityHtml}${dlItems}
        </dl>${sourceText ? `
        <p class="profile-source">${escapeHtml(sourceText)}</p>` : ''}
      </section>`;
}

export function renderPlantProfileSections(
  displayPlantName,
  detail = {},
  plantFamily = '',
) {
  const profileEntries = [
    ...(detail?.profile ? [{ profile: detail.profile, isAdditional: false }] : []),
    ...(detail?.additionalProfiles || [])
      .map((profile) => ({ profile, isAdditional: true })),
  ];
  return profileEntries
    .map(({ profile, isAdditional }) => renderSinglePlantProfileSection(
      displayPlantName,
      profile,
      detail,
      plantFamily,
      isAdditional,
    ))
    .join('');
}

export function getPlantProfileTopicLabels(profile = {}) {
  return [
    [profile.habit || profile.height, '特徴'],
    [profile.distribution, '分布'],
    [profile.distinguishingFeatures, '見分け方'],
    [profile.habitat, '生育環境'],
    [profile.flowerPeriod, '花期'],
  ]
    .filter(([value]) => String(value || '').trim())
    .map(([, label]) => label);
}

export function buildPlantProfileMetaDescription(
  displayPlantName,
  profile = {},
  detail = {},
  plantFamily = '',
) {
  const sourcePlantName = String(profile.sourcePlantName || displayPlantName).trim();
  const scientificName = String(profile.scientificName || detail?.scientificName || '').trim();
  const family = String(profile.family || plantFamily || detail?.familyName || detail?.family || '').trim();
  const similarTaxa = String(profile.similarTaxa || '').trim();
  const distinguishingFeatures = String(profile.distinguishingFeatures || '').trim();
  const source = String(profile.source || '').trim();
  const identity = [scientificName, family].filter(Boolean).join('・');
  const comparison = similarTaxa ? `${similarTaxa}との見分け方` : '類似種との見分け方';
  const profileIdentity = `${sourcePlantName}${identity ? `（${identity}）` : ''}`;
  const profileTopics = getPlantProfileTopicLabels(profile)
    .filter((label) => label !== '見分け方');
  const topicParts = [
    ...profileTopics,
    ...(distinguishingFeatures ? [comparison] : []),
  ];
  const topicSummary = topicParts.length > 0
    ? topicParts.join('・')
    : '形態情報';
  const raw = [
    `${displayPlantName}の植物プロフィール。`,
    sourcePlantName !== displayPlantName
      ? `出典では「${sourcePlantName}」として記載。`
      : '',
    `${profileIdentity}の${topicSummary}を${source ? `『${source}』に基づいて` : ''}掲載。`,
    distinguishingFeatures ? `識別点：${distinguishingFeatures}` : '',
  ].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  return raw.length <= 180 ? raw : `${raw.slice(0, 177).trimEnd()}…`;
}
